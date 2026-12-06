import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

/**
 * Resource locators and option lists shared by the FluentEvent resources.
 * Each locator has a searchable list mode first (the default), then the modes
 * the API can address the record by. The modes are written out in full,
 * inside `modes`, so the linter sees them as locator modes.
 */

const idMode = (placeholder: string) => ({
	displayName: 'By ID',
	name: 'id',
	type: 'string' as const,
	placeholder,
	validation: [
		{
			type: 'regex' as const,
			properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 12' },
		},
	],
});

/** A calendar (a group of events), by ID. */
export const calendarLocator: INodeProperties = {
	displayName: 'Calendar',
	name: 'calendarId',
	description: 'The calendar, by its numeric ID. Calendars group events.',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a calendar...',
			typeOptions: { searchListMethod: 'searchCalendars', searchable: true },
		},
		idMode('e.g. 1'),
	],
};

/** An event, by ID. */
export const eventLocator: INodeProperties = {
	displayName: 'Event',
	name: 'eventId',
	description: 'The event, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select an event...',
			typeOptions: { searchListMethod: 'searchEvents', searchable: true },
		},
		idMode('e.g. 3'),
	],
};

/** An event, by ID or by the slug in its page URL (Event > Get only). */
export const eventLocatorWithSlug: INodeProperties = {
	...eventLocator,
	description: "The event, by its numeric ID or by the slug in its page's URL",
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select an event...',
			typeOptions: { searchListMethod: 'searchEvents', searchable: true },
		},
		idMode('e.g. 3'),
		{
			displayName: 'By Slug',
			name: 'slug',
			type: 'string',
			placeholder: 'e.g. makers-night',
			validation: [
				{
					type: 'regex',
					properties: {
						regex: '^[a-z0-9_-]+$',
						errorMessage: 'Enter the slug as in the URL, e.g. makers-night',
					},
				},
			],
		},
	],
};

/** A guest of the chosen event, by ID. */
export const guestLocator: INodeProperties = {
	displayName: 'Guest',
	name: 'guestId',
	description: "The guest, by its numeric ID. The list shows the guests of the chosen 'Event'.",
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a guest...',
			typeOptions: { searchListMethod: 'searchGuests', searchable: true },
		},
		idMode('e.g. 42'),
	],
};

/** A WordPress user, by ID. */
export const userLocator: INodeProperties = {
	displayName: 'WordPress User',
	name: 'userId',
	description: 'Links the guest to a WordPress user account, by user ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	routing: {
		send: {
			type: 'body',
			property: 'user_id',
			value: "={{ Number($value && typeof $value === 'object' ? $value.value : $value) || null }}",
		},
	},
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a user...',
			typeOptions: { searchListMethod: 'searchUsers', searchable: true },
		},
		idMode('e.g. 7'),
	],
};

/** A published WordPress page, by ID (the events page setting). */
export const pageLocator: INodeProperties = {
	displayName: 'Events Page',
	name: 'pageId',
	description:
		'The published page that lists the events, by page ID. FluentEvent adds its events block to it.',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a page...',
			typeOptions: { searchListMethod: 'searchPages', searchable: true },
		},
		idMode('e.g. 12'),
	],
	routing: {
		send: {
			type: 'body',
			property: 'events_page_id',
			value: "={{ Number($value && typeof $value === 'object' ? $value.value : $value) || 0 }}",
		},
	},
};

/** An event shown in the FluentCommunity portal, by ID. */
export const communityEventLocator: INodeProperties = {
	displayName: 'Event',
	name: 'eventId',
	description: 'The event, by its numeric ID. The list shows the events the connected user can see in the portal.',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select an event...',
			typeOptions: { searchListMethod: 'searchCommunityEvents', searchable: true },
		},
		idMode('e.g. 3'),
	],
};

export const CALENDAR_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Draft', value: 'draft', description: 'Hidden; its events have no public pages' },
	{ name: 'Private', value: 'private', description: 'No public page for its events' },
	{ name: 'Public', value: 'public', description: 'Its public and unlisted events have pages' },
];

export const EVENT_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Draft', value: 'draft', description: 'Not published' },
	{ name: 'Private', value: 'private', description: 'Published, but with no public page' },
	{ name: 'Public', value: 'public', description: 'Listed on the events page and open by link' },
	{
		name: 'Unlisted',
		value: 'unlisted',
		description: 'Left off the events page, but opens by direct link',
	},
];

export const VENUE_TYPE_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Hybrid', value: 'hybrid', description: "Both a venue and an 'Online URL'" },
	{ name: 'In Person', value: 'offline', description: "At the place in 'Venue'" },
	{ name: 'Online', value: 'online', description: "At the link in 'Online URL'" },
];

export const ENTRY_TYPE_OPTIONS: INodePropertyOptions[] = [
	{
		name: 'None (View Only)',
		value: 'none',
		description: 'Nobody registers; every viewer sees the whole event, meeting link included',
	},
	{
		name: 'Open Registration',
		value: 'open',
		description: 'A Register button that asks for a name and email',
	},
	{ name: 'RSVP', value: 'rsvp', description: 'Members answer going or not going' },
];

export const GUEST_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Cancelled', value: 'cancelled', description: 'The host cancelled the registration' },
	{ name: 'Checked In', value: 'checked_in', description: 'The guest came to the event' },
	{ name: 'Going', value: 'going', description: 'Registered and holding a seat' },
	{ name: 'Not Going', value: 'not_going', description: 'The guest said they are not coming' },
	{
		name: 'Waitlisted',
		value: 'waitlisted',
		description: 'Waiting for a seat on a full event; holds no seat',
	},
];
