import type { INodeProperties } from 'n8n-workflow';
import { getManyFields, operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['user'], operation });

export const userOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['user'] } },
	options: [
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many users',
			description:
				'List WordPress users that can be linked to a guest, by display name, 50 at most',
			routing: operationRouting({ method: 'GET', path: '/users', rootProperty: 'users' }),
		},
	],
	default: 'getAll',
};

export const userFields: INodeProperties[] = [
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
				displayName: 'Roles',
				name: 'roles',
				description: 'Only users with one of these roles, separated by commas, e.g. administrator, editor',
				type: 'string',
				default: '',
				placeholder: 'e.g. subscriber, editor',
				routing: {
					send: {
						type: 'query',
						property: 'role_in',
						value: "={{ String($value || '').replace(/\\s+/g, '') || undefined }}",
					},
				},
			},
			{
				displayName: 'Search',
				name: 'search',
				description: 'Only users whose login, email or display name contains this text',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'search', value: '={{ $value || undefined }}' } },
			},
		],
	},
];
