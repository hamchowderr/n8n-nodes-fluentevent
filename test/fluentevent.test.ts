import type { IDataObject, IHttpRequestOptions, IN8nHttpFullResponse } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import {
	bulkDeleted,
	calendarWithStats,
	eventBySlug,
	eventTimesToBody,
	guestIdsToBody,
	idList,
	recordWith,
	refusedRegistration,
	reportOverview,
	statAmounts,
	trendRows,
	wallClockTime,
} from '../nodes/Fluentevent/shared/fluentevent';
import { context, rl } from './helpers';

const request = (body: IDataObject = {}): IHttpRequestOptions => ({ url: '/events', body });
const response = (body: unknown): IN8nHttpFullResponse => ({ statusCode: 200, headers: {}, body });

describe('wallClockTime', () => {
	it('keeps a time without an offset as the wall-clock time', () => {
		expect(wallClockTime('2026-12-18T18:00', 'America/New_York')).toBe('2026-12-18 18:00:00');
		expect(wallClockTime('2026-12-18 18:00:30', 'UTC')).toBe('2026-12-18 18:00:30');
		expect(wallClockTime('2026-12-18', 'UTC')).toBe('2026-12-18 00:00:00');
	});

	it('shows an instant in the event time zone', () => {
		expect(wallClockTime('2026-12-18T23:00:00Z', 'America/New_York')).toBe('2026-12-18 18:00:00');
		expect(wallClockTime('2026-12-18T18:00:00+01:00', 'UTC')).toBe('2026-12-18 17:00:00');
	});

	it('refuses text that is not a date', () => {
		expect(wallClockTime('soon', 'UTC')).toBeUndefined();
	});
});

describe('eventTimesToBody', () => {
	it('sends start_at, end_at and timezone', async () => {
		const { ctx } = context({
			startAt: '2026-12-18T18:00:00',
			endAt: '2026-12-18T21:00:00',
			timezone: 'America/New_York',
		});
		const out = await eventTimesToBody.call(ctx, request({ title: 'Makers Night' }));
		expect(out.body).toEqual({
			title: 'Makers Night',
			start_at: '2026-12-18 18:00:00',
			end_at: '2026-12-18 21:00:00',
			timezone: 'America/New_York',
		});
	});

	it('names the parameter that is not a date', async () => {
		const { ctx } = context({ startAt: 'soon', endAt: '2026-12-18T21:00:00', timezone: 'UTC' });
		await expect(eventTimesToBody.call(ctx, request())).rejects.toThrow("'soon' in 'Start'");
	});

	it('names a time zone that does not exist', async () => {
		const { ctx } = context({ startAt: '2026-12-18T18:00:00Z', endAt: '2026-12-18T21:00:00Z', timezone: 'Mars/Base' });
		await expect(eventTimesToBody.call(ctx, request())).rejects.toThrow("'Mars/Base' isn't a time zone");
	});
});

describe('guest IDs', () => {
	it('parses a list of IDs', () => {
		expect(idList('12, 13 20')).toEqual([12, 13, 20]);
		expect(idList([1, '2'])).toEqual([1, 2]);
		expect(idList('12, x')).toBeUndefined();
		expect(idList('')).toBeUndefined();
	});

	it('sends guest_ids and refuses more than 100', async () => {
		const { ctx } = context({ guestIds: '1, 2' });
		expect((await guestIdsToBody.call(ctx, request({ action: 'delete' }))).body).toEqual({
			action: 'delete',
			guest_ids: [1, 2],
		});
		const many = Array.from({ length: 101 }, (_, index) => index + 1).join(',');
		const { ctx: tooMany } = context({ guestIds: many });
		await expect(guestIdsToBody.call(tooMany, request())).rejects.toThrow('1 to 100 guest IDs');
	});
});

describe('response shapes', () => {
	it('recordWith keeps the extras beside the record', async () => {
		const { ctx } = context({});
		const out = await recordWith('event', ['public_url'])
			.call(ctx, [{ json: { event: { id: 1 }, public_url: 'https://example.com/event/x/', other: 1 } }], response({}));
		expect(out).toEqual([{ json: { id: 1, public_url: 'https://example.com/event/x/' } }]);
	});

	it('statAmounts and calendarWithStats flatten the figures', async () => {
		expect(statAmounts({ total_events: { title: 'Events', amount: 2 }, plain: 3 })).toEqual({
			total_events: 2,
			plain: 3,
		});
		const { ctx } = context({});
		const out = await calendarWithStats.call(
			ctx,
			[{ json: { calendar: { id: 1 }, stats: { total_guests: { amount: 9 } } } }],
			response({}),
		);
		expect(out).toEqual([{ json: { id: 1, stats: { total_guests: 9 } } }]);
	});

	it('reportOverview returns one item with plain numbers', async () => {
		const { ctx } = context({});
		const out = await reportOverview.call(
			ctx,
			[{ json: { stats: { total_events: { amount: 5 } }, upcoming_events: [{ id: 1 }] } }],
			response({}),
		);
		expect(out).toEqual([
			{ json: { total_events: 5, ongoing_events: [], upcoming_events: [{ id: 1 }], top_events: [] } },
		]);
	});

	it('trendRows returns one item per day', async () => {
		const { ctx } = context({});
		const out = await trendRows.call(
			ctx,
			[
				{
					json: {
						granularity: 'day',
						xAxisData: ['2026-12-05', '2026-12-06'],
						series: [
							{ name: 'Total Guests', data: [1, 9] },
							{ name: 'Checked In', data: [0, 1] },
						],
					},
				},
			],
			response({}),
		);
		expect(out).toEqual([
			{ json: { date: '2026-12-05', granularity: 'day', total_guests: 1, checked_in: 0 } },
			{ json: { date: '2026-12-06', granularity: 'day', total_guests: 9, checked_in: 1 } },
		]);
	});

	it('bulkDeleted reports the deletion', async () => {
		const { ctx } = context({});
		expect(await bulkDeleted.call(ctx, [{ json: { message: 'Deleted' } }], response({}))).toEqual([
			{ json: { deleted: true, message: 'Deleted' } },
		]);
	});

	it('refusedRegistration turns a refusal into an error and passes answers through', async () => {
		const { ctx } = context({});
		const refused = { message: 'You are already registered.', status: null, refusal: 'already_registered' };
		await expect(
			refusedRegistration.call(ctx, [{ json: refused }], response(refused)),
		).rejects.toThrow('You are already registered. [item 0]');
		const answered = [{ json: { message: "You're going!", status: 'going' } }];
		expect(await refusedRegistration.call(ctx, answered, response(answered[0].json))).toBe(answered);
	});
});

describe('eventBySlug', () => {
	it('asks by-slug when Event is given By Slug', async () => {
		const { ctx } = context({ eventId: rl('slug', 'makers-night') });
		expect(await eventBySlug.call(ctx, { url: '/events/{eventId}' })).toMatchObject({
			url: '/events/by-slug',
			qs: { slug: 'makers-night' },
		});
	});

	it('leaves an ID request alone', async () => {
		const { ctx } = context({ eventId: rl('id', '3') });
		expect(await eventBySlug.call(ctx, { url: '/events/3' })).toEqual({ url: '/events/3' });
	});
});
