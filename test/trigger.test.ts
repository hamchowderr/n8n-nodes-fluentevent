import type { IDataObject, INode, IPollFunctions } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';
import {
	FluenteventTrigger,
	highestId,
	newerThan,
} from '../nodes/FluenteventTrigger/FluenteventTrigger.node';

const node: INode = {
	id: 'node-1',
	name: 'FluentEvent Trigger',
	type: 'n8n-nodes-fluentevent.fluenteventTrigger',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

const guests = (...ids: number[]) => ({ guests: { data: ids.map((id) => ({ id })), last_page: 1 } });
const events = (...list: Array<[number, number]>) => ({
	events: { data: list.map(([id, count]) => ({ id, guests_count: count })), last_page: 1 },
});

function poller(
	mode: 'manual' | 'trigger',
	staticData: IDataObject,
	bodies: IDataObject[],
	parameters: IDataObject,
	typeVersion = 1,
) {
	const request = vi.fn();
	for (const body of bodies) request.mockResolvedValueOnce({ statusCode: 200, body });
	const getNodeParameter = (name: string, fallback?: unknown, options?: IDataObject) => {
		const found = name
			.split('.')
			.reduce<unknown>((at, key) => (at && typeof at === 'object' ? (at as IDataObject)[key] : undefined), parameters);
		const value = found === undefined ? fallback : found;
		if (options?.extractValue && value && typeof value === 'object') {
			return (value as IDataObject).value;
		}
		return value;
	};
	const partial: Partial<IPollFunctions> = {
		getNode: () => ({ ...node, typeVersion }),
		getMode: () => mode,
		getNodeParameter: getNodeParameter as IPollFunctions['getNodeParameter'],
		getWorkflowStaticData: () => staticData,
		helpers: {
			httpRequestWithAuthentication: request,
			returnJsonArray: (data: IDataObject[]) => data.map((json) => ({ json })),
		} as unknown as IPollFunctions['helpers'],
	};
	return { ctx: partial as IPollFunctions, request };
}

const trigger = new FluenteventTrigger();
const oneEvent = { event: 'newGuest', eventId: { __rl: true, mode: 'list', value: '3' } };
const anyEvent = { event: 'newGuest', eventId: { __rl: true, mode: 'list', value: '' } };

describe('cursor helpers', () => {
	it('keeps records above the cursor, oldest first', () => {
		expect(newerThan(5, [{ id: 8 }, { id: 4 }, { id: 6 }])).toEqual([{ id: 6 }, { id: 8 }]);
	});

	it('moves the cursor to the highest ID', () => {
		expect(highestId(5, [{ id: 8 }, { id: 2 }])).toBe(8);
		expect(highestId(5, [])).toBe(5);
	});
});

describe('New Guest on one event', () => {
	it('starts after the newest guest on the first poll', async () => {
		const staticData: IDataObject = {};
		const { ctx, request } = poller('trigger', staticData, [guests(9)], oneEvent);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(staticData['newGuest:3']).toBe(9);
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/events/3/guests',
			qs: { per_page: 1, order_by: 'id', order_type: 'DESC' },
		});
	});

	it('emits new guests oldest first and moves the cursor', async () => {
		const staticData: IDataObject = { 'newGuest:3': 9 };
		const { ctx } = poller('trigger', staticData, [guests(12, 11, 9, 8)], oneEvent);
		expect(await trigger.poll.call(ctx)).toEqual([[{ json: { id: 11 } }, { json: { id: 12 } }]]);
		expect(staticData['newGuest:3']).toBe(12);
	});

	it('returns nothing when no guest is new', async () => {
		const staticData: IDataObject = { 'newGuest:3': 9 };
		const { ctx } = poller('trigger', staticData, [guests(9, 8)], oneEvent);
		expect(await trigger.poll.call(ctx)).toBeNull();
	});

	it('shows the newest guest in a manual test without moving the cursor', async () => {
		const staticData: IDataObject = { 'newGuest:3': 2 };
		const { ctx } = poller('manual', staticData, [guests(9)], oneEvent);
		expect(await trigger.poll.call(ctx)).toEqual([[{ json: { id: 9 } }]]);
		expect(staticData['newGuest:3']).toBe(2);
	});
});

describe('New Guest on every event', () => {
	it('reads only events with guests and collects new guests from each', async () => {
		const staticData: IDataObject = { 'newGuest:': 9 };
		const { ctx, request } = poller(
			'trigger',
			staticData,
			[events([1, 4], [2, 0], [3, 3]), guests(10, 7), guests(11, 9)],
			anyEvent,
		);
		expect(await trigger.poll.call(ctx)).toEqual([[{ json: { id: 10 } }, { json: { id: 11 } }]]);
		expect(staticData['newGuest:']).toBe(11);
		expect(request.mock.calls.map((call) => call[1].url)).toEqual([
			'/events',
			'/events/1/guests',
			'/events/3/guests',
		]);
	});

	it('starts after the newest guest of any event', async () => {
		const staticData: IDataObject = {};
		const { ctx } = poller('trigger', staticData, [events([1, 2], [3, 5]), guests(4), guests(9)], anyEvent);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(staticData['newGuest:']).toBe(9);
	});
});

describe('New Event', () => {
	it('starts after the newest event, then emits new ones', async () => {
		const staticData: IDataObject = {};
		const first = poller('trigger', staticData, [events([2, 0], [5, 0])], { event: 'newEvent' });
		expect(await trigger.poll.call(first.ctx)).toBeNull();
		expect(staticData['newEvent:']).toBe(5);

		const next = poller('trigger', staticData, [events([6, 0], [2, 0], [5, 0])], { event: 'newEvent' });
		expect(await trigger.poll.call(next.ctx)).toEqual([[{ json: { id: 6, guests_count: 0 } }]]);
		expect(staticData['newEvent:']).toBe(6);
	});

	it('is never usable as a tool', () => {
		expect(trigger.description.usableAsTool).toBeUndefined();
	});
});

describe('version 1.1 reads the event from Filters', () => {
	it('polls only the event in Filters', async () => {
		const staticData: IDataObject = {};
		const parameters = { event: 'newGuest', filters: { eventId: { __rl: true, mode: 'id', value: '3' } } };
		const { ctx, request } = poller('trigger', staticData, [guests(9)], parameters, 1.1);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(staticData['newGuest:3']).toBe(9);
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/events/3/guests' });
	});

	it('watches every event when Filters is empty', async () => {
		const staticData: IDataObject = {};
		const { ctx, request } = poller('trigger', staticData, [events([3, 1]), guests(9)], { event: 'newGuest', filters: {} }, 1.1);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(staticData['newGuest:']).toBe(9);
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/events' });
	});

	it('ignores a leftover top-level Event', async () => {
		const staticData: IDataObject = {};
		const parameters = { ...oneEvent, filters: {} };
		const { ctx } = poller('trigger', staticData, [events([5, 1]), guests(4)], parameters, 1.1);
		await trigger.poll.call(ctx);
		expect(staticData['newGuest:']).toBe(4);
	});
});
