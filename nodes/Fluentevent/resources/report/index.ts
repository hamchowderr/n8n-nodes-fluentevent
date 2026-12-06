import type { INodeProperties } from 'n8n-workflow';
import { reportOverview, trendRows } from '../../shared/fluentevent';
import { operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['report'], operation });
const ymd = "={{ $value ? String($value).slice(0, 10) : undefined }}";

export const reportOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['report'] } },
	options: [
		{
			name: 'Get Guest Trends',
			value: 'getGuestTrends',
			action: 'Get guest trends',
			description:
				'Count new guests, check-ins and cancellations per day (or per month for long ranges), one item per day',
			routing: operationRouting({
				method: 'GET',
				path: '/reports/guest-trends',
				transform: [trendRows],
			}),
		},
		{
			name: 'Get Overview',
			value: 'getOverview',
			action: 'Get overview report',
			description:
				'Retrieve the dashboard totals (events, guests, check-ins) with the ongoing, upcoming and top events',
			routing: operationRouting({
				method: 'GET',
				path: '/reports',
				transform: [reportOverview],
			}),
		},
	],
	default: 'getOverview',
};

export const reportFields: INodeProperties[] = [
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['getGuestTrends']) },
		options: [
			{
				displayName: 'From Date',
				name: 'startDate',
				description: 'The first day to count. Default: 7 days ago.',
				type: 'dateTime',
				default: '',
				routing: { send: { type: 'query', property: 'start_date', value: ymd } },
			},
			{
				displayName: 'To Date',
				name: 'endDate',
				description: "The last day to count, at most 5 years after 'From Date'. Default: today.",
				type: 'dateTime',
				default: '',
				routing: { send: { type: 'query', property: 'end_date', value: ymd } },
			},
		],
	},
];
