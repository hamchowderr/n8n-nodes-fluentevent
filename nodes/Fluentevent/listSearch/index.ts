import type {
	IDataObject,
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
} from 'n8n-workflow';
import { fluentApiRequest, getPath } from '../shared/transport';

const SEARCH_PAGE_SIZE = 50;

function paginatorHasMore(paginator: unknown, page: number): boolean {
	const lastPage = Number(getPath(paginator, 'last_page') ?? 0);
	return lastPage > page;
}

/** The event ID chosen in the node, or '' when none is chosen yet. */
function chosenEventId(context: ILoadOptionsFunctions): string {
	try {
		const value = context.getCurrentNodeParameter('eventId', { extractValue: true });
		return value === undefined || value === null ? '' : String(value);
	} catch {
		return '';
	}
}

function eventLabel(event: IDataObject): string {
	const when = String(event.start_at_local ?? event.start_at ?? '').slice(0, 16);
	const status = event.status && event.status !== 'public' ? `, ${String(event.status)}` : '';
	return `${String(event.title)} (${when}${status}, #${String(event.id)})`;
}

/** Calendars, searched by title or slug (the lightweight options list). */
async function searchCalendars(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const qs: IDataObject = {};
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(this, 'GET', '/calendars/options', qs);
	const records = (getPath(response, 'calendars') as IDataObject[] | undefined) ?? [];
	const results: INodeListSearchItems[] = records.map((calendar) => ({
		name: `${String(calendar.title)} (#${String(calendar.id)})`,
		value: String(calendar.id),
	}));
	return { results };
}

/** Events, upcoming first, searched by title. */
async function searchEvents(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const page = paginationToken ? Number(paginationToken) : 1;
	const qs: IDataObject = { page, per_page: SEARCH_PAGE_SIZE };
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(this, 'GET', '/events', qs);
	const paginator = getPath(response, 'events');
	const records = (getPath(paginator, 'data') as IDataObject[] | undefined) ?? [];
	const results: INodeListSearchItems[] = records.map((event) => ({
		name: eventLabel(event),
		value: String(event.id),
	}));
	return { results, paginationToken: paginatorHasMore(paginator, page) ? String(page + 1) : undefined };
}

/** Guests of the event chosen in 'Event', newest first, searched by name or email. */
async function searchGuests(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const eventId = chosenEventId(this);
	if (!eventId) return { results: [] };
	const page = paginationToken ? Number(paginationToken) : 1;
	const qs: IDataObject = { page, per_page: SEARCH_PAGE_SIZE };
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(
		this,
		'GET',
		`/events/${encodeURIComponent(eventId)}/guests`,
		qs,
	);
	const paginator = getPath(response, 'guests');
	const records = (getPath(paginator, 'data') as IDataObject[] | undefined) ?? [];
	const results: INodeListSearchItems[] = records.map((guest) => ({
		name: `${String(guest.name)} <${String(guest.email)}>, ${String(guest.status)} (#${String(guest.id)})`,
		value: String(guest.id),
	}));
	return { results, paginationToken: paginatorHasMore(paginator, page) ? String(page + 1) : undefined };
}

/** WordPress users, searched by login, email or display name (50 at most). */
async function searchUsers(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const qs: IDataObject = {};
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(this, 'GET', '/users', qs);
	const records = (getPath(response, 'users') as IDataObject[] | undefined) ?? [];
	return {
		results: records.map((user) => ({
			name: `${String(user.name)} <${String(user.email)}> (#${String(user.id)})`,
			value: String(user.id),
		})),
	};
}

/** Published pages, searched by title (50 at most). */
async function searchPages(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const qs: IDataObject = { key: 'events_page_id' };
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(this, 'GET', '/settings/pages', qs);
	const records = (getPath(response, 'pages') as IDataObject[] | undefined) ?? [];
	return {
		results: records.map((page) => ({
			name: `${String(page.title)} (#${String(page.id)})`,
			value: String(page.id),
			url: page.link as string | undefined,
		})),
	};
}

/** Events the connected user can see in the FluentCommunity portal, upcoming first. */
async function searchCommunityEvents(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const page = paginationToken ? Number(paginationToken) : 1;
	const qs: IDataObject = { page, per_page: SEARCH_PAGE_SIZE };
	if (filter) qs.search = filter;
	const response = await fluentApiRequest.call(this, 'GET', '/community/events', qs);
	const records = (getPath(response, 'events') as IDataObject[] | undefined) ?? [];
	return {
		results: records.map((event) => ({ name: eventLabel(event), value: String(event.id) })),
		paginationToken: paginatorHasMore(response, page) ? String(page + 1) : undefined,
	};
}

export const listSearch = {
	searchCalendars,
	searchEvents,
	searchGuests,
	searchUsers,
	searchPages,
	searchCommunityEvents,
};
