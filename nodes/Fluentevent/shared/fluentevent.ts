import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	IN8nHttpFullResponse,
	JsonObject,
	PostReceiveAction,
	PreSendAction,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { getPath } from './transport';

/**
 * FluentEvent request and response shapes that one n8n parameter can't
 * express on its own: event times in the event's time zone, the guest ID list
 * of the bulk action, and responses that keep useful values beside the record.
 */

function itemIndexOf(context: IExecuteSingleFunctions): number {
	try {
		return context.getItemIndex();
	} catch {
		return 0;
	}
}

function withBody(requestOptions: IHttpRequestOptions, values: IDataObject): IHttpRequestOptions {
	return { ...requestOptions, body: { ...((requestOptions.body as IDataObject) ?? {}), ...values } };
}

const OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Turns a date-time into the `Y-m-d H:i:s` wall-clock time FluentEvent reads
 * in `timeZone`. A value with an offset or `Z` is an instant: it is shown in
 * `timeZone`. A value without one is taken as already in `timeZone`.
 */
export function wallClockTime(value: string, timeZone: string): string | undefined {
	const text = value.trim();
	if (!OFFSET.test(text)) {
		const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?/.exec(text);
		if (match) return `${match[1]} ${match[2]}${match[3] ?? ':00'}`;
		const date = /^(\d{4}-\d{2}-\d{2})$/.exec(text);
		return date ? `${date[1]} 00:00:00` : undefined;
	}
	const instant = new Date(text);
	if (Number.isNaN(instant.getTime())) return undefined;
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23',
	}).formatToParts(instant);
	const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
	return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}:${part('second')}`;
}

/**
 * preSend: sends 'Start' and 'End' as `start_at` and `end_at`, wall-clock times
 * in 'Time Zone', which goes as `timezone`.
 */
export const eventTimesToBody: PreSendAction = async function (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const timeZone = String(this.getNodeParameter('timezone', 'UTC') || 'UTC').trim();
	const itemIndex = itemIndexOf(this);
	const convert = (name: string, label: string) => {
		const raw = String(this.getNodeParameter(name, '') ?? '');
		let time: string | undefined;
		try {
			time = wallClockTime(raw, timeZone);
		} catch {
			throw new NodeOperationError(this.getNode(), `'${timeZone}' isn't a time zone`, {
				description: "Enter an IANA time zone in 'Time Zone', e.g. America/New_York or UTC.",
				itemIndex,
			});
		}
		if (!time) {
			throw new NodeOperationError(this.getNode(), `'${raw}' in '${label}' isn't a date and time`, {
				description: `Enter '${label}' as a date and time, e.g. 2026-12-18 18:00:00.`,
				itemIndex,
			});
		}
		return time;
	};
	return withBody(requestOptions, {
		start_at: convert('startAt', 'Start'),
		end_at: convert('endAt', 'End'),
		timezone: timeZone,
	});
};

/** `12, 13` or `[12, 13]` → `[12, 13]`; anything that isn't a positive whole number is refused. */
export function idList(value: unknown): number[] | undefined {
	const parts = Array.isArray(value) ? value : String(value ?? '').split(/[\s,]+/);
	const ids: number[] = [];
	for (const part of parts) {
		const text = String(part).trim();
		if (text === '') continue;
		if (!/^\d+$/.test(text) || Number(text) < 1) return undefined;
		ids.push(Number(text));
	}
	return ids.length > 0 ? ids : undefined;
}

/** preSend: sends 'Guest IDs' as the `guest_ids` list of the bulk action (100 at most). */
export const guestIdsToBody: PreSendAction = async function (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const raw = this.getNodeParameter('guestIds', '');
	const ids = idList(raw);
	if (!ids || ids.length > 100) {
		throw new NodeOperationError(this.getNode(), "'Guest IDs' needs 1 to 100 guest IDs", {
			description: 'Enter guest IDs separated by commas, e.g. 12, 13, 20.',
			itemIndex: itemIndexOf(this),
		});
	}
	return withBody(requestOptions, { guest_ids: ids });
};

/**
 * postReceive factory: returns the record at `root` with the response's other
 * top-level values in `extras` added to it, e.g. an event with its `public_url`.
 */
export function recordWith(root: string, extras: string[]): PostReceiveAction {
	return async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
	): Promise<INodeExecutionData[]> {
		const body = items[0]?.json ?? {};
		const record = getPath(body, root);
		if (!record || typeof record !== 'object') return [];
		const json: IDataObject = { ...(record as IDataObject) };
		for (const key of extras) {
			if (body[key] !== undefined) json[key] = body[key];
		}
		return [{ json }];
	};
}

/** `{ total_events: { title, icon, amount } }` → `{ total_events: amount }` */
export function statAmounts(stats: unknown): IDataObject {
	const amounts: IDataObject = {};
	if (!stats || typeof stats !== 'object') return amounts;
	for (const [key, value] of Object.entries(stats as IDataObject)) {
		amounts[key] =
			value && typeof value === 'object' ? ((value as IDataObject).amount as number) : value;
	}
	return amounts;
}

/** postReceive: a calendar with its figures as `stats: { total_events: 2, ... }`. */
export const calendarWithStats: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const body = items[0]?.json ?? {};
	const calendar = body.calendar as IDataObject | undefined;
	if (!calendar) return [];
	return [{ json: { ...calendar, stats: statAmounts(body.stats) } }];
};

/** postReceive: the dashboard figures as plain numbers, with the event lists beside them. */
export const reportOverview: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const body = items[0]?.json ?? {};
	return [
		{
			json: {
				...statAmounts(body.stats),
				ongoing_events: body.ongoing_events ?? [],
				upcoming_events: body.upcoming_events ?? [],
				top_events: body.top_events ?? [],
			},
		},
	];
};

/** `Total Guests` → `total_guests` */
const seriesKey = (name: unknown) =>
	String(name ?? '')
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_|_$/g, '');

/**
 * postReceive: the guest trends chart as one item per day (or month), e.g.
 * `{ date: '2026-12-06', total_guests: 9, checked_in: 1, cancelled: 1 }`.
 */
export const trendRows: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const body = items[0]?.json ?? {};
	const dates = Array.isArray(body.xAxisData) ? (body.xAxisData as string[]) : [];
	const series = Array.isArray(body.series) ? (body.series as IDataObject[]) : [];
	return dates.map((date, index) => {
		const json: IDataObject = { date, granularity: body.granularity as string };
		for (const line of series) {
			const data = Array.isArray(line.data) ? (line.data as number[]) : [];
			json[seriesKey(line.name)] = data[index] ?? 0;
		}
		return { json };
	});
};

/**
 * postReceive: a registration that FluentEvent refused answers HTTP 200 with
 * `status: null` and a `refusal` code; this turns it into an error.
 */
export const refusedRegistration: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = (response.body ?? {}) as IDataObject;
	if (body.refusal) {
		const itemIndex = itemIndexOf(this);
		throw new NodeApiError(this.getNode(), body as JsonObject, {
			message: `${String(body.message ?? 'FluentEvent refused the registration')} [item ${itemIndex}]`,
			description: `FluentEvent saved nothing (reason: ${String(body.refusal)}).`,
			itemIndex,
		});
	}
	return items;
};

/** postReceive: the result of a bulk delete, `{ deleted: true, message }`. */
export const bulkDeleted: PostReceiveAction = async function (
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	return [{ json: { deleted: true, message: items[0]?.json?.message ?? '' } }];
};

interface LocatorValue {
	mode?: string;
	value?: unknown;
}

/**
 * preSend: when 'Event' is given By Slug, asks `GET /events/by-slug?slug=`
 * instead of `GET /events/{id}`.
 */
export const eventBySlug: PreSendAction = async function (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const locator = this.getNodeParameter('eventId', undefined, { extractValue: false }) as
		| LocatorValue
		| undefined;
	if (!locator || typeof locator !== 'object' || locator.mode !== 'slug') return requestOptions;
	const slug = String(locator.value ?? '').trim();
	return {
		...requestOptions,
		url: '/events/by-slug',
		qs: { ...((requestOptions.qs as IDataObject) ?? {}), slug },
	};
};
