import type { INodeProperties } from 'n8n-workflow';
import { communityEventLocator } from '../../shared/descriptions';
import { refusedRegistration } from '../../shared/fluentevent';
import { getManyFields, operationRouting, outputFields } from '../../shared/routing';

/** Fields kept by 'Simplified' for an event in the FluentCommunity portal. */
const COMMUNITY_EVENT_SIMPLE_FIELDS = [
	'id',
	'title',
	'status',
	'start_at_local',
	'end_at_local',
	'timezone',
	'venue_type',
	'space_slug',
	'guest_count',
	'my_status',
];

/** Every field a portal event has (1.3.0, from the plugin source, 2026-12-06), for 'Selected Fields'. */
const COMMUNITY_EVENT_ALL_FIELDS = [
	'address',
	'capacity',
	'cover_url',
	'edit_url',
	'end_at',
	'end_at_local',
	'end_at_site',
	'entry_type',
	'guest_count',
	'has_meeting_url',
	'id',
	'is_full',
	'is_past',
	'my_status',
	'online_meeting_url',
	'register_nonce',
	'registration_open',
	'slug',
	'space',
	'space_slug',
	'spots_left',
	'start_at',
	'start_at_local',
	'start_at_site',
	'start_display',
	'status',
	'timezone',
	'title',
	'venue',
	'venue_type',
	'waitlist',
];

const show = (operation: string[]) => ({ resource: ['communityEvent'], operation });
const query = (property: string) => ({
	send: { type: 'query' as const, property, value: '={{ $value || undefined }}' },
});

export const communityEventOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['communityEvent'] } },
	options: [
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many community events',
			description:
				'List the events the connected user can see in the FluentCommunity portal, upcoming first',
			routing: operationRouting({
				method: 'GET',
				path: '/community/events',
				rootProperty: 'events',
				simplifyFields: COMMUNITY_EVENT_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Post Slug',
			value: 'getPostSlug',
			action: 'Get community event post slug',
			description:
				"Find the slug of the FluentCommunity post that shows an event, from the event's slug and its space",
			routing: operationRouting({ method: 'GET', path: '/community/events/by-slug' }),
		},
		{
			name: 'Register',
			value: 'register',
			action: 'Register for community event',
			description:
				'Answer going or not going to an event as the connected WordPress user, as a member does in the portal',
			routing: operationRouting({
				method: 'POST',
				path: '/community/events/{eventId}/register',
				postReceive: [refusedRegistration],
			}),
		},
	],
	default: 'getAll',
};

export const communityEventFields: INodeProperties[] = [
	{ ...communityEventLocator, displayOptions: { show: show(['register']) } },

	// Register
	{
		displayName: 'Answer',
		name: 'status',
		description:
			"Going takes a seat (or a waitlist place on a full event with a waitlist); Not Going gives it up",
		type: 'options',
		options: [
			{ name: 'Going', value: 'going' },
			{ name: 'Not Going', value: 'not_going' },
		],
		default: 'going',
		required: true,
		displayOptions: { show: show(['register']) },
		routing: { send: { type: 'body', property: 'status' } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['register']) },
		options: [
			{
				displayName: 'Name',
				name: 'name',
				description:
					"The name to register under, on events with open registration. Default: the user's display name.",
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'name', value: '={{ $value || undefined }}' } },
			},
		],
	},

	// Get Post Slug
	{
		displayName: 'Event Slug',
		name: 'eventSlug',
		description: "The slug in the event's URL, e.g. makers-night",
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. makers-night',
		displayOptions: { show: show(['getPostSlug']) },
		routing: { send: { type: 'query', property: 'slug' } },
	},
	{
		displayName: 'Space Slug',
		name: 'spaceSlug',
		description:
			'The slug of the space the event is posted in. Leave empty for an event posted outside any space.',
		type: 'string',
		default: '',
		placeholder: 'e.g. meetups',
		// Version 1 only: from 1.1 it lives in 'Options'.
		displayOptions: { show: { ...show(['getPostSlug']), '@version': [1] } },
		routing: { send: { type: 'query', property: 'space' } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...show(['getPostSlug']), '@version': [{ _cnd: { gte: 1.1 } }] } },
		options: [
			{
				displayName: 'Space Slug',
				name: 'spaceSlug',
				description:
					'The slug of the space the event is posted in. Leave out for an event posted outside any space.',
				type: 'string',
				default: '',
				placeholder: 'e.g. meetups',
				routing: query('space'),
			},
		],
	},

	// Get Many
	...getManyFields(show(['getAll'])),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'From Date',
				name: 'from',
				description: "Only events still running on or after this day, in 'Time Zone'",
				type: 'dateTime',
				default: '',
				routing: {
					send: {
						type: 'query',
						property: 'from',
						value: '={{ $value ? String($value).slice(0, 10) : undefined }}',
					},
				},
			},
			{
				displayName: 'Period',
				name: 'scope',
				type: 'options',
				options: [
					{ name: 'Past', value: 'past', description: 'Events that have ended, latest first' },
					{ name: 'Upcoming', value: 'upcoming', description: 'Events that have not ended, soonest first' },
				],
				default: 'upcoming',
				routing: { send: { type: 'query', property: 'scope' } },
			},
			{
				displayName: 'Search',
				name: 'search',
				description: 'Only events whose title contains this text',
				type: 'string',
				default: '',
				routing: query('search'),
			},
			{
				displayName: 'Space Slug',
				name: 'space',
				description: 'Only events posted in this space, by its slug',
				type: 'string',
				default: '',
				placeholder: 'e.g. meetups',
				routing: query('space'),
			},
			{
				displayName: 'Time Zone',
				name: 'timezone',
				description: "The time zone of 'From Date' and 'To Date'. Default: the site's.",
				type: 'string',
				default: '',
				placeholder: 'e.g. America/New_York',
				routing: query('timezone'),
			},
			{
				displayName: 'To Date',
				name: 'to',
				description: "Only events starting on or before this day, in 'Time Zone'",
				type: 'dateTime',
				default: '',
				routing: {
					send: {
						type: 'query',
						property: 'to',
						value: '={{ $value ? String($value).slice(0, 10) : undefined }}',
					},
				},
			},
		],
	},

	...outputFields(show(['getAll']), 'id', COMMUNITY_EVENT_ALL_FIELDS),
];
