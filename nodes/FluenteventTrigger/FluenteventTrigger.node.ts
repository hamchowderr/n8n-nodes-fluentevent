import {
	NodeConnectionTypes,
	type IDataObject,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type IPollFunctions,
} from 'n8n-workflow';
import { listSearch } from '../Fluentevent/listSearch';
import { eventLocator } from '../Fluentevent/shared/descriptions';
import { fluentApiRequest, getPath } from '../Fluentevent/shared/transport';

/**
 * Polling trigger. FluentEvent has no outgoing webhooks, so the trigger reads
 * the lists and remembers the highest ID it has seen: guest and event IDs only
 * grow. The guest list sorts by ID, newest first; the events list has no ID
 * sort, so New Event reads every page.
 */

const PAGE_SIZE = 100;
const MAX_PAGES = 50;

const idOf = (record: IDataObject) => Number(record.id ?? 0) || 0;

/** The highest ID in `records`, or `cursor` when none is higher. */
export function highestId(cursor: number, records: IDataObject[]): number {
	return records.reduce((max, record) => Math.max(max, idOf(record)), cursor);
}

/** Records with an ID above `cursor`, oldest first. */
export function newerThan(cursor: number, records: IDataObject[]): IDataObject[] {
	return records.filter((record) => idOf(record) > cursor).sort((a, b) => idOf(a) - idOf(b));
}

type PollContext = IPollFunctions;

async function eventsPage(this: PollContext, page: number, perPage: number) {
	const response = await fluentApiRequest.call(this, 'GET', '/events', { page, per_page: perPage });
	const paginator = getPath(response, 'events');
	const records = getPath(paginator, 'data');
	return {
		records: Array.isArray(records) ? (records as IDataObject[]) : [],
		lastPage: Number(getPath(paginator, 'last_page') ?? 1),
	};
}

async function allEvents(this: PollContext): Promise<IDataObject[]> {
	const events: IDataObject[] = [];
	for (let page = 1; page <= MAX_PAGES; page++) {
		const { records, lastPage } = await eventsPage.call(this, page, PAGE_SIZE);
		events.push(...records);
		if (page >= lastPage || records.length < PAGE_SIZE) break;
	}
	return events;
}

/** One event's guests with an ID above `cursor`, read newest first until an older one shows. */
async function guestsAfter(
	this: PollContext,
	eventId: string,
	cursor: number,
): Promise<IDataObject[]> {
	const fresh: IDataObject[] = [];
	for (let page = 1; page <= MAX_PAGES; page++) {
		const response = await fluentApiRequest.call(
			this,
			'GET',
			`/events/${encodeURIComponent(eventId)}/guests`,
			{ page, per_page: PAGE_SIZE, order_by: 'id', order_type: 'DESC' },
		);
		const records = getPath(response, 'guests.data');
		const guests = Array.isArray(records) ? (records as IDataObject[]) : [];
		const newer = guests.filter((guest) => idOf(guest) > cursor);
		fresh.push(...newer);
		if (guests.length < PAGE_SIZE || newer.length < guests.length) break;
	}
	return fresh;
}

/** The newest guest of one event, if it has any. */
async function newestGuest(this: PollContext, eventId: string): Promise<IDataObject | undefined> {
	const response = await fluentApiRequest.call(
		this,
		'GET',
		`/events/${encodeURIComponent(eventId)}/guests`,
		{ page: 1, per_page: 1, order_by: 'id', order_type: 'DESC' },
	);
	const records = getPath(response, 'guests.data');
	return Array.isArray(records) ? (records[0] as IDataObject | undefined) : undefined;
}

/** The newest guest of one event, or of every event that has guests. */
async function newestGuestOf(this: PollContext, eventId: string): Promise<IDataObject | undefined> {
	const eventIds = eventId
		? [eventId]
		: (await allEvents.call(this))
				.filter((event) => Number(event.guests_count ?? 1) > 0)
				.map((event) => String(event.id));
	let newest: IDataObject | undefined;
	for (const id of eventIds) {
		const guest = await newestGuest.call(this, id);
		if (guest && (!newest || idOf(guest) > idOf(newest))) newest = guest;
	}
	return newest;
}

/** New guests of one event, or of every event that has guests. */
async function guestsSince(this: PollContext, eventId: string, cursor: number) {
	if (eventId) return guestsAfter.call(this, eventId, cursor);
	const events = (await allEvents.call(this)).filter((event) => Number(event.guests_count ?? 1) > 0);
	const fresh: IDataObject[] = [];
	for (const event of events) {
		fresh.push(...(await guestsAfter.call(this, String(event.id), cursor)));
	}
	return fresh;
}

export class FluenteventTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FluentEvent Trigger',
		name: 'fluenteventTrigger',
		icon: {
			light: 'file:../../icons/fluentevent.svg',
			dark: 'file:../../icons/fluentevent.dark.svg',
		},
		group: ['trigger'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a guest registers or is added, or an event is created',
		defaults: {
			name: 'FluentEvent Trigger',
		},
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fluenteventApi', required: true }],
		properties: [
			{
				displayName: 'Trigger On',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'New Event',
						value: 'newEvent',
						description: 'An event is created, in any calendar and with any status',
					},
					{
						name: 'New Guest',
						value: 'newGuest',
						description: 'Someone registers or RSVPs, or a guest is added to an event',
					},
				],
				default: 'newGuest',
				required: true,
			},
			{
				...eventLocator,
				description: 'Only guests of this event. Leave empty for every event.',
				required: false,
				// Version 1 only: from 1.1 it lives in 'Filters'.
				displayOptions: { show: { event: ['newGuest'], '@version': [1] } },
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { event: ['newGuest'], '@version': [{ _cnd: { gte: 1.1 } }] } },
				options: [
					{
						...eventLocator,
						description: 'Only guests of this event. Leave out for every event.',
						required: false,
					},
				],
			},
		],
	};

	methods = { listSearch };

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const eventName = this.getNodeParameter('event') as string;
		const eventId =
			eventName === 'newGuest'
				? String(
						this.getNodeParameter(
							this.getNode().typeVersion >= 1.1 ? 'filters.eventId' : 'eventId',
							'',
							{ extractValue: true },
						) ?? '',
					).trim()
				: '';

		const staticData = this.getWorkflowStaticData('node');
		const key = `${eventName}:${eventId}`;
		const cursor = staticData[key] as number | undefined;

		// Manual test: show the newest record, without touching the cursor.
		if (this.getMode() === 'manual') {
			const newest =
				eventName === 'newEvent'
					? newerThan(0, await allEvents.call(this)).pop()
					: await newestGuestOf.call(this, eventId);
			return newest ? [this.helpers.returnJsonArray([newest])] : null;
		}

		if (eventName === 'newEvent') {
			const events = await allEvents.call(this);
			// First poll after activation: start after the newest event.
			if (cursor === undefined) {
				staticData[key] = highestId(0, events);
				return null;
			}
			const fresh = newerThan(cursor, events);
			if (fresh.length === 0) return null;
			staticData[key] = highestId(cursor, fresh);
			return [this.helpers.returnJsonArray(fresh)];
		}

		// First poll after activation: start after the newest guest.
		if (cursor === undefined) {
			const newest = await newestGuestOf.call(this, eventId);
			staticData[key] = newest ? idOf(newest) : 0;
			return null;
		}

		const fresh = newerThan(cursor, await guestsSince.call(this, eventId, cursor));
		if (fresh.length === 0) return null;
		staticData[key] = highestId(cursor, fresh);
		return [this.helpers.returnJsonArray(fresh)];
	}
}
