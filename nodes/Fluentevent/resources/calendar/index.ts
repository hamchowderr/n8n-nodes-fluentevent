import type { INodeProperties } from 'n8n-workflow';
import { CALENDAR_STATUS_OPTIONS, calendarLocator } from '../../shared/descriptions';
import { calendarWithStats } from '../../shared/fluentevent';
import { getManyFields, operationRouting, outputFields } from '../../shared/routing';

/** Fields kept by 'Simplified' for a calendar. */
const CALENDAR_SIMPLE_FIELDS = [
	'id',
	'title',
	'slug',
	'status',
	'meta',
	'events_count',
	'guests_count',
	'stats',
	'created_at',
	'updated_at',
];

/** Every field a calendar has (1.3.0, live on nodes-lab, 2026-12-06), for 'Selected Fields'. */
const CALENDAR_ALL_FIELDS = [
	'created_at',
	'created_by',
	'creator_name',
	'description',
	'events_count',
	'guests_count',
	'id',
	'meta',
	'slug',
	'stats',
	'status',
	'title',
	'updated_at',
];

const show = (operation: string[]) => ({ resource: ['calendar'], operation });
const body = (property: string) => ({ send: { type: 'body' as const, property } });

export const calendarOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['calendar'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create calendar',
			description: 'Add a calendar to group events',
			routing: operationRouting({
				method: 'POST',
				path: '/calendars',
				rootProperty: 'calendar',
				simplifyFields: CALENDAR_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete calendar',
			description: 'Permanently remove a calendar',
			routing: operationRouting({ method: 'DELETE', path: '/calendars/{calendarId}', deleted: true }),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get calendar',
			description: 'Retrieve a calendar with its event and guest totals',
			routing: operationRouting({
				method: 'GET',
				path: '/calendars/{calendarId}',
				simplifyFields: CALENDAR_SIMPLE_FIELDS,
				transform: [calendarWithStats],
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many calendars',
			description: 'List calendars, each with its number of events and guests',
			routing: operationRouting({
				method: 'GET',
				path: '/calendars',
				rootProperty: 'calendars',
				simplifyFields: CALENDAR_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update calendar',
			description:
				"Change a calendar. FluentEvent saves the whole calendar, so 'Title' and 'Status' are always sent.",
			routing: operationRouting({
				method: 'PATCH',
				path: '/calendars/{calendarId}',
				rootProperty: 'calendar',
				simplifyFields: CALENDAR_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'getAll',
};

export const calendarFields: INodeProperties[] = [
	{ ...calendarLocator, displayOptions: { show: show(['delete', 'get', 'update']) } },

	// Create and Update
	{
		displayName: 'Title',
		name: 'title',
		description: 'The calendar name',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Community Meetups',
		displayOptions: { show: show(['create', 'update']) },
		routing: body('title'),
	},
	{
		displayName: 'Status',
		name: 'status',
		description: 'Who can see the events of this calendar on the website',
		type: 'options',
		options: CALENDAR_STATUS_OPTIONS,
		default: 'public',
		required: true,
		displayOptions: { show: show(['create', 'update']) },
		routing: body('status'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create', 'update']) },
		options: [
			{
				displayName: 'Slug',
				name: 'slug',
				description:
					"The calendar's unique slug. Left out, FluentEvent makes it from 'Title', also on update.",
				type: 'string',
				default: '',
				placeholder: 'e.g. community-meetups',
				routing: body('slug'),
			},
			{
				displayName: 'Theme Color',
				name: 'themeColor',
				description: 'The calendar color, as #rrggbb',
				type: 'color',
				default: '#0099ff',
				routing: body('theme_color'),
			},
		],
	},

	// Get Many
	...getManyFields(show(['getAll']), { paginated: false }),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Search',
				name: 'search',
				description: 'Only calendars whose title or slug contains this text',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'search', value: '={{ $value || undefined }}' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				description: 'Only calendars with this status',
				type: 'options',
				options: CALENDAR_STATUS_OPTIONS,
				default: 'public',
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},
	{
		displayName: 'Sort',
		name: 'sort',
		type: 'collection',
		placeholder: 'Add Sort',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Order By',
				name: 'orderBy',
				type: 'options',
				options: [
					{ name: 'Created At', value: 'created_at' },
					{ name: 'ID', value: 'id' },
					{ name: 'Slug', value: 'slug' },
					{ name: 'Status', value: 'status' },
					{ name: 'Title', value: 'title' },
					{ name: 'Updated At', value: 'updated_at' },
				],
				default: 'id',
				routing: { send: { type: 'query', property: 'order_by' } },
			},
			{
				displayName: 'Direction',
				name: 'orderType',
				type: 'options',
				options: [
					{ name: 'Ascending', value: 'ASC' },
					{ name: 'Descending', value: 'DESC' },
				],
				default: 'DESC',
				routing: { send: { type: 'query', property: 'order_type' } },
			},
		],
	},

	...outputFields(show(['create', 'get', 'getAll', 'update']), 'id', CALENDAR_ALL_FIELDS),
];
