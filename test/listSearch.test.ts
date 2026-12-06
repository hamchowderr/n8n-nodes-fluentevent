import type { ILoadOptionsFunctions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentevent/listSearch';
import { loader } from './helpers';

const withEvent = (ctx: ILoadOptionsFunctions, value: unknown) =>
	Object.assign(ctx, { getCurrentNodeParameter: () => value }) as ILoadOptionsFunctions;

describe('listSearch', () => {
	it('searchCalendars uses the light options list', async () => {
		const { ctx, request } = loader([{ calendars: [{ id: 1, title: 'Lab Meetups' }] }]);
		const out = await listSearch.searchCalendars.call(ctx, 'lab');
		expect(out).toEqual({ results: [{ name: 'Lab Meetups (#1)', value: '1' }] });
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/calendars/options',
			qs: { search: 'lab' },
		});
	});

	it('searchEvents labels events with their time and a non-public status, and pages', async () => {
		const { ctx, request } = loader([
			{
				events: {
					data: [
						{ id: 1, title: 'Makers Night', start_at_local: '2026-12-18 18:00:00', status: 'public' },
						{ id: 5, title: 'Draft Planning Call', start_at_local: '2026-12-20 09:00:00', status: 'draft' },
					],
					last_page: 3,
				},
			},
		]);
		const out = await listSearch.searchEvents.call(ctx);
		expect(out.results).toEqual([
			{ name: 'Makers Night (2026-12-18 18:00, #1)', value: '1' },
			{ name: 'Draft Planning Call (2026-12-20 09:00, draft, #5)', value: '5' },
		]);
		expect(out.paginationToken).toBe('2');
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/events', qs: { page: 1, per_page: 50 } });
	});

	it('searchGuests lists the chosen event’s guests', async () => {
		const { ctx, request } = loader([
			{
				guests: {
					data: [{ id: 4, name: 'Ada', email: 'ada@example.com', status: 'going' }],
					last_page: 1,
				},
			},
		]);
		const out = await listSearch.searchGuests.call(withEvent(ctx, '3'), 'ada');
		expect(out).toEqual({
			results: [{ name: 'Ada <ada@example.com>, going (#4)', value: '4' }],
			paginationToken: undefined,
		});
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/events/3/guests',
			qs: { page: 1, per_page: 50, search: 'ada' },
		});
	});

	it('searchGuests is empty until an event is chosen', async () => {
		const { ctx, request } = loader([]);
		expect(await listSearch.searchGuests.call(withEvent(ctx, ''))).toEqual({ results: [] });
		expect(request).not.toHaveBeenCalled();
	});

	it('searchUsers and searchPages list plain arrays', async () => {
		const { ctx, request } = loader([
			{ users: [{ id: 3, name: 'Lab Member', email: 'member@example.com' }] },
			{ pages: [{ id: 2, title: 'Sample Page', link: 'https://example.com/sample-page/' }] },
		]);
		expect((await listSearch.searchUsers.call(ctx, 'lab')).results).toEqual([
			{ name: 'Lab Member <member@example.com> (#3)', value: '3' },
		]);
		expect((await listSearch.searchPages.call(ctx)).results).toEqual([
			{ name: 'Sample Page (#2)', value: '2', url: 'https://example.com/sample-page/' },
		]);
		expect(request.mock.calls[1][1]).toMatchObject({
			url: '/settings/pages',
			qs: { key: 'events_page_id' },
		});
	});

	it('searchCommunityEvents pages by the top-level last_page', async () => {
		const { ctx, request } = loader([
			{ events: [{ id: 2, title: 'Monthly Webinar', start_at_local: '2026-12-10 17:00:00' }], last_page: 2 },
		]);
		const out = await listSearch.searchCommunityEvents.call(ctx);
		expect(out.paginationToken).toBe('2');
		expect(request.mock.calls[0][1].url).toBe('/community/events');
	});
});
