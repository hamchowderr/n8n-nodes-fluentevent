import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { listSearch } from './listSearch';
import { calendarFields, calendarOperations } from './resources/calendar';
import { communityEventFields, communityEventOperations } from './resources/communityEvent';
import { eventFields, eventOperations } from './resources/event';
import { guestFields, guestOperations } from './resources/guest';
import { reportFields, reportOperations } from './resources/report';
import { settingFields, settingOperations } from './resources/setting';
import { userFields, userOperations } from './resources/user';

export class Fluentevent implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FluentEvent',
		name: 'fluentevent',
		icon: {
			light: 'file:../../icons/fluentevent.svg',
			dark: 'file:../../icons/fluentevent.dark.svg',
		},
		group: ['transform'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Manage calendars, events and guest lists, check guests in, and read event reports in FluentEvent',
		defaults: {
			name: 'FluentEvent',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fluenteventApi', required: true }],
		requestDefaults: {
			// The credential turns these relative paths into the site's REST URL.
			ignoreHttpStatusErrors: true,
			returnFullResponse: true,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Calendar', value: 'calendar' },
					{ name: 'Community Event', value: 'communityEvent' },
					{ name: 'Event', value: 'event' },
					{ name: 'Guest', value: 'guest' },
					{ name: 'Report', value: 'report' },
					{ name: 'Setting', value: 'setting' },
					{ name: 'User', value: 'user' },
				],
				default: 'event',
			},
			calendarOperations,
			...calendarFields,
			communityEventOperations,
			...communityEventFields,
			eventOperations,
			...eventFields,
			guestOperations,
			...guestFields,
			reportOperations,
			...reportFields,
			settingOperations,
			...settingFields,
			userOperations,
			...userFields,
		],
	};

	methods = { listSearch };
}
