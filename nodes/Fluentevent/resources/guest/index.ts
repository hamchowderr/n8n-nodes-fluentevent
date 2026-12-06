import type { INodeProperties } from 'n8n-workflow';
import {
	eventLocator,
	GUEST_STATUS_OPTIONS,
	guestLocator,
	userLocator,
} from '../../shared/descriptions';
import { bulkDeleted, guestIdsToBody } from '../../shared/fluentevent';
import {
	addToBody,
	getManyFields,
	operationRouting,
	outputFields,
} from '../../shared/routing';

/** Fields kept by 'Simplified' for a guest. */
const GUEST_SIMPLE_FIELDS = [
	'id',
	'event_id',
	'name',
	'email',
	'status',
	'user_id',
	'source',
	'checked_in_at',
	'created_at',
	'updated_at',
];

/** Every field a guest has (1.3.0, live on nodes-lab, 2026-12-06), for 'Selected Fields'. */
const GUEST_ALL_FIELDS = [
	'avatar',
	'calendar_id',
	'checked_in_at',
	'created_at',
	'email',
	'event_id',
	'group_id',
	'id',
	'is_buyer',
	'name',
	'source',
	'status',
	'updated_at',
	'user_id',
];

const show = (operation: string[]) => ({ resource: ['guest'], operation });
const body = (property: string) => ({ send: { type: 'body' as const, property } });

const sendEmailOption = (description: string): INodeProperties => ({
	displayName: 'Send Email',
	name: 'sendEmail',
	description,
	type: 'boolean',
	default: false,
	routing: body('send_email'),
});

export const guestOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['guest'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create guest',
			description: 'Add a guest to an event. Admins can add guests past the capacity.',
			routing: operationRouting({
				method: 'POST',
				path: '/events/{eventId}/guests',
				rootProperty: 'guest',
				simplifyFields: GUEST_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete guest',
			description: "Permanently remove a guest from an event's guest list",
			routing: operationRouting({
				method: 'DELETE',
				path: '/events/{eventId}/guests/{guestId}',
				deleted: true,
			}),
		},
		{
			name: 'Delete Many',
			value: 'deleteMany',
			action: 'Delete many guests',
			description: 'Permanently remove up to 100 guests of one event at once. No emails are sent.',
			routing: operationRouting({
				method: 'POST',
				path: '/events/{eventId}/guests/bulk-action',
				preSend: [addToBody({ action: 'delete' }), guestIdsToBody],
				postReceive: [bulkDeleted],
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many guests',
			description: "List an event's guests, newest first",
			routing: operationRouting({
				method: 'GET',
				path: '/events/{eventId}/guests',
				rootProperty: 'guests.data',
				simplifyFields: GUEST_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update guest',
			description: "Change a guest's name, email, linked user or status, e.g. check them in",
			routing: operationRouting({
				method: 'PATCH',
				path: '/events/{eventId}/guests/{guestId}',
				rootProperty: 'guest',
				simplifyFields: GUEST_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update Many',
			value: 'updateMany',
			action: 'Update many guests',
			description:
				'Move up to 100 guests of one event to a status at once, e.g. check them in. Returns the guests that changed.',
			routing: operationRouting({
				method: 'POST',
				path: '/events/{eventId}/guests/bulk-action',
				rootProperty: 'guests',
				simplifyFields: GUEST_SIMPLE_FIELDS,
				preSend: [addToBody({ action: 'change_status' }), guestIdsToBody],
			}),
		},
	],
	default: 'getAll',
};

export const guestFields: INodeProperties[] = [
	{
		...eventLocator,
		description: 'The event whose guest list to use',
		displayOptions: { show: show(['create', 'delete', 'deleteMany', 'getAll', 'update', 'updateMany']) },
	},
	{ ...guestLocator, displayOptions: { show: show(['delete', 'update']) } },

	// Create
	{
		displayName: 'Name',
		name: 'name',
		description: "The guest's name",
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Ada Lovelace',
		displayOptions: { show: show(['create']) },
		routing: body('name'),
	},
	{
		displayName: 'Email',
		name: 'email',
		description: "The guest's email address. Each email can be on an event once.",
		type: 'string',
		placeholder: 'e.g. name@email.com',
		default: '',
		required: true,
		displayOptions: { show: show(['create']) },
		routing: body('email'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: [
			sendEmailOption(
				'Whether to send the confirmation email (going) or the waitlist email (waitlisted)',
			),
			{
				displayName: 'Status',
				name: 'status',
				description: "The guest's status. Default: Going.",
				type: 'options',
				options: GUEST_STATUS_OPTIONS,
				default: 'going',
				routing: body('status'),
			},
			userLocator,
		],
	},

	// Update
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: [
			{
				displayName: 'Email',
				name: 'email',
				description: "The guest's email address",
				type: 'string',
				placeholder: 'e.g. name@email.com',
				default: '',
				routing: body('email'),
			},
			{
				displayName: 'Name',
				name: 'name',
				description: "The guest's name",
				type: 'string',
				default: '',
				routing: body('name'),
			},
			sendEmailOption(
				'Whether to email the guest when the status changes: confirmation (going), cancellation (not going, cancelled) or waitlist',
			),
			{
				displayName: 'Status',
				name: 'status',
				description: "The guest's new status",
				type: 'options',
				options: GUEST_STATUS_OPTIONS,
				default: 'checked_in',
				routing: body('status'),
			},
			userLocator,
		],
	},

	// Delete
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['delete']) },
		options: [
			sendEmailOption('Whether to send the cancellation email to a guest who was going or checked in'),
		],
	},

	// Update Many and Delete Many
	{
		displayName: 'Guest IDs',
		name: 'guestIds',
		description: 'IDs of the guests of this event, separated by commas, 100 at most',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 12, 13, 20',
		displayOptions: { show: show(['deleteMany', 'updateMany']) },
	},
	{
		displayName: 'Status',
		name: 'status',
		description: 'The status to move the guests to',
		type: 'options',
		options: GUEST_STATUS_OPTIONS,
		default: 'checked_in',
		required: true,
		displayOptions: { show: show(['updateMany']) },
		routing: body('status'),
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['updateMany']) },
		options: [
			sendEmailOption(
				'Whether to email each changed guest: confirmation (going), cancellation (not going, cancelled) or waitlist',
			),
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
				displayName: 'Search',
				name: 'search',
				description: 'Only guests whose name or email contains this text',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'search', value: '={{ $value || undefined }}' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				description: 'Only guests with this status',
				type: 'options',
				options: GUEST_STATUS_OPTIONS,
				default: 'going',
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
					{ name: 'Email', value: 'email' },
					{ name: 'ID', value: 'id' },
					{ name: 'Name', value: 'name' },
					{ name: 'Status', value: 'status' },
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

	...outputFields(show(['create', 'getAll', 'update', 'updateMany']), 'id', GUEST_ALL_FIELDS),
];
