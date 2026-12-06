import type { INodeProperties } from 'n8n-workflow';
import { pageLocator } from '../../shared/descriptions';
import { recordWith } from '../../shared/fluentevent';
import { addToBody, getManyFields, operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['setting'], operation });
const body = (property: string) => ({ send: { type: 'body' as const, property } });
const enabled = (property: string) => ({
	send: { type: 'body' as const, property: `${property}.enabled`, value: '={{ !!$value }}' },
});

/** The page settings FluentEvent has; `events_page_id` is the only one in 1.3.0. */
const EVENTS_PAGE = { key: 'events_page_id' };

export const settingOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['setting'] } },
	options: [
		{
			name: 'Create Events Page',
			value: 'createPage',
			action: 'Create events page',
			description:
				'Publish a new page holding the events block and make it the events page. Returns the general settings.',
			routing: operationRouting({
				method: 'POST',
				path: '/settings/create-page',
				preSend: [addToBody(EVENTS_PAGE)],
				transform: [recordWith('settings', ['pages'])],
			}),
		},
		{
			name: 'Get Email',
			value: 'getEmail',
			action: 'Get email settings',
			description: 'Retrieve the sender name and address, reply-to and footer of FluentEvent emails',
			routing: operationRouting({ method: 'GET', path: '/settings/email', rootProperty: 'settings' }),
		},
		{
			name: 'Get Email Notifications',
			value: 'getEmailNotifications',
			action: 'Get email notification settings',
			description: 'Retrieve which guest emails are on and when guest reminders go out',
			routing: operationRouting({
				method: 'GET',
				path: '/settings/email-notifications',
				rootProperty: 'settings',
			}),
		},
		{
			name: 'Get General',
			value: 'getGeneral',
			action: 'Get general settings',
			description: 'Retrieve the events view, the event URL slug and the events page',
			routing: operationRouting({
				method: 'GET',
				path: '/settings/general',
				transform: [recordWith('settings', ['pages'])],
			}),
		},
		{
			name: 'Get Many Pages',
			value: 'getPages',
			action: 'Get many pages',
			description:
				'List published pages that can be the events page, 50 at most, each saying whether it holds the events block',
			routing: operationRouting({
				method: 'GET',
				path: '/settings/pages',
				rootProperty: 'pages',
				qs: EVENTS_PAGE,
			}),
		},
		{
			name: 'Preview Email',
			value: 'previewEmail',
			action: 'Preview email',
			description: 'Render a guest email with sample data, as its subject and HTML',
			routing: operationRouting({
				method: 'GET',
				path: '/settings/email-notifications/preview/{emailType}',
			}),
		},
		{
			name: 'Update Email',
			value: 'updateEmail',
			action: 'Update email settings',
			description:
				"Change the sender, reply-to and footer of FluentEvent emails. 'From Name' and 'From Email' are required; fields left out keep their value.",
			routing: operationRouting({
				method: 'POST',
				path: '/settings/email',
				rootProperty: 'settings',
			}),
		},
		{
			name: 'Update Email Notifications',
			value: 'updateEmailNotifications',
			action: 'Update email notification settings',
			description:
				'Turn guest emails on or off and set when reminders go out. Emails left out keep their setting.',
			routing: operationRouting({
				method: 'POST',
				path: '/settings/email-notifications',
				rootProperty: 'settings',
			}),
		},
		{
			name: 'Update General',
			value: 'updateGeneral',
			action: 'Update general settings',
			description: 'Change the events view, the event URL slug or the events page. Fields left out keep their value.',
			routing: operationRouting({
				method: 'POST',
				path: '/settings/general',
				transform: [recordWith('settings', ['pages'])],
			}),
		},
	],
	default: 'getGeneral',
};

export const settingFields: INodeProperties[] = [
	// Create Events Page
	{
		displayName: 'Title',
		name: 'title',
		description: 'The title of the new page',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Events',
		displayOptions: { show: show(['createPage']) },
		routing: body('title'),
	},

	// Get Many Pages
	...getManyFields(show(['getPages']), { paginated: false }),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getPages']) },
		options: [
			{
				displayName: 'Search',
				name: 'search',
				description: 'Only pages whose title contains this text',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'search', value: '={{ $value || undefined }}' } },
			},
		],
	},

	// Preview Email
	{
		displayName: 'Email',
		name: 'emailType',
		description: 'Which guest email to render',
		type: 'options',
		options: [
			{ name: 'Cancellation', value: 'cancellation', description: 'Sent when a registration is cancelled' },
			{ name: 'Confirmation', value: 'confirmation', description: 'Sent when a guest is going' },
			{ name: 'Reminder', value: 'reminder', description: 'Sent before the event starts' },
			{ name: 'Waitlist', value: 'waitlist', description: 'Sent when a guest joins the waitlist' },
		],
		default: 'confirmation',
		required: true,
		displayOptions: { show: show(['previewEmail']) },
	},

	// Update Email
	{
		displayName: 'From Name',
		name: 'fromName',
		description: 'The sender name of FluentEvent emails',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Lab Events',
		displayOptions: { show: show(['updateEmail']) },
		routing: body('from_name'),
	},
	{
		displayName: 'From Email',
		name: 'fromEmail',
		description: 'The sender address of FluentEvent emails',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. name@email.com',
		displayOptions: { show: show(['updateEmail']) },
		routing: body('from_email'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['updateEmail']) },
		options: [
			{
				displayName: 'Footer',
				name: 'emailFooter',
				description: 'Text or HTML shown at the bottom of every email. Left out, it keeps its value.',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				routing: body('email_footer'),
			},
			{
				displayName: 'Reply-To Email',
				name: 'replyToEmail',
				description: 'The address replies go to. Left out, it keeps its value.',
				type: 'string',
				default: '',
				placeholder: 'e.g. name@email.com',
				routing: body('reply_to_email'),
			},
			{
				displayName: 'Reply-To Name',
				name: 'replyToName',
				description: 'The name replies go to. Left out, it keeps its value.',
				type: 'string',
				default: '',
				routing: body('reply_to_name'),
			},
		],
	},

	// Update Email Notifications
	{
		displayName: 'Guest Reminders',
		name: 'reminderEnabled',
		description: 'Whether guests who hold a seat get reminder emails before the event',
		type: 'boolean',
		default: true,
		displayOptions: { show: show(['updateEmailNotifications']) },
		routing: enabled('reminder_to_guest'),
	},
	{
		displayName: 'Reminder Times',
		name: 'reminderTimes',
		description: 'When each reminder goes out, between 5 minutes and 30 days before the event',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Reminder',
		default: { time: [{ value: 24, unit: 'hours' }] },
		required: true,
		displayOptions: { show: show(['updateEmailNotifications']) },
		options: [
			{
				displayName: 'Reminder',
				name: 'time',
				values: [
					{
						displayName: 'Amount',
						name: 'value',
						description: 'How many units before the event',
						type: 'number',
						typeOptions: { minValue: 1 },
						default: 24,
					},
					{
						displayName: 'Unit',
						name: 'unit',
						type: 'options',
						options: [
							{ name: 'Days', value: 'days' },
							{ name: 'Hours', value: 'hours' },
							{ name: 'Minutes', value: 'minutes' },
						],
						default: 'hours',
					},
				],
			},
		],
		routing: {
			send: {
				type: 'body',
				property: 'reminder_to_guest.times',
				value:
					'={{ ($value.time || []).map((time) => ({ value: Number(time.value), unit: time.unit })) }}',
			},
		},
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['updateEmailNotifications']) },
		options: [
			{
				displayName: 'Cancellation Email',
				name: 'cancellation',
				description: 'Whether a guest gets an email when their registration is cancelled',
				type: 'boolean',
				default: true,
				routing: enabled('registration_cancellation'),
			},
			{
				displayName: 'Confirmation Email',
				name: 'confirmation',
				description: 'Whether a guest gets an email when they are going',
				type: 'boolean',
				default: true,
				routing: enabled('registration_confirmation'),
			},
			{
				displayName: 'Waitlist Email',
				name: 'waitlist',
				description: 'Whether a guest gets an email when they join the waitlist',
				type: 'boolean',
				default: true,
				routing: enabled('registration_waitlist'),
			},
		],
	},

	// Update General
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['updateGeneral']) },
		options: [
			{
				displayName: 'Default Events View',
				name: 'defaultEventsView',
				description: 'How the events page lists events at first',
				type: 'options',
				options: [
					{ name: 'Calendar', value: 'calendar' },
					{ name: 'Cards', value: 'cards' },
					{ name: 'Timeline', value: 'timeline' },
				],
				default: 'timeline',
				routing: body('default_events_view'),
			},
			{
				displayName: 'Event URL Slug',
				name: 'eventSlug',
				description:
					'The URL part before each event page, e.g. "event" in /event/makers-night. Letters, numbers, hyphens and underscores.',
				type: 'string',
				default: '',
				placeholder: 'e.g. event',
				routing: body('event_slug'),
			},
			{ ...pageLocator },
			{
				displayName: 'Hide View Switch',
				name: 'disableEventViewSwitch',
				description: 'Whether to hide the switch that lets visitors change the events view',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'disable_event_view_switch',
						value: "={{ $value ? 'yes' : 'no' }}",
					},
				},
			},
		],
	},
];
