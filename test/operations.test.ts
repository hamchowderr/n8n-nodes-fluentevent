import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { Fluentevent } from '../nodes/Fluentevent/Fluentevent.node';
import codex from '../nodes/Fluentevent/Fluentevent.node.json';
import routesJson from '../docs/research/fluentevent-routes.json';

interface Route {
	m: string;
	p: string;
	op?: string;
	also?: string;
	listSearch?: string;
	skip?: string;
}

const routes = routesJson as Route[];

/** `/feeds/{feed_id}/comments/{comment_id}` → `/feeds/{}/comments/{}` */
const normalise = (path: string) => path.replace(/\{\w+\}/g, '{}');
const known = new Map(routes.map((route) => [`${route.m} ${normalise(route.p)}`, route]));

const description = new Fluentevent().description;
const operations = description.properties.filter(
	(property): property is INodeProperties => property.name === 'operation',
);

const rows = operations.flatMap((property) =>
	(property.options as INodePropertyOptions[]).map((option) => ({
		resource: String(property.displayOptions?.show?.resource?.[0]),
		operation: String(option.value),
		option,
	})),
);

const routeOf = (option: INodePropertyOptions) => {
	const request = option.routing?.request;
	return known.get(`${String(request?.method)} ${normalise(String(request?.url))}`);
};

describe('every operation calls a documented FluentEvent route', () => {
	it.each(rows.map((row) => [`${row.resource}.${row.operation}`, row]))('%s', (_name, row) => {
		expect(row.option.routing?.request?.method).toBeTruthy();
		expect(routeOf(row.option)).toBeDefined();
	});
});

describe('coverage: every FluentEvent route an API client can call', () => {
	const implemented = new Set(rows.map((row) => `${row.resource}.${row.operation}`));

	it.each(routes.filter((route) => route.op).map((route) => [`${route.m} ${route.p}`, route]))(
		'%s is an operation',
		(_name, route) => {
			expect(implemented.has(String(route.op))).toBe(true);
			if (route.also) expect(implemented.has(route.also)).toBe(true);
		},
	);

	it('says why each route without an operation is left out', () => {
		for (const route of routes) {
			expect(Boolean(route.op || route.listSearch || route.skip)).toBe(true);
			if (route.skip) expect(route.skip.length).toBeGreaterThan(20);
		}
	});

	it('maps each operation to the route listed for it', () => {
		for (const row of rows) {
			const route = routeOf(row.option);
			const name = `${row.resource}.${row.operation}`;
			const listed = routes.filter((candidate) => candidate.op === name || candidate.also === name);
			expect(listed.map((candidate) => `${candidate.m} ${normalise(candidate.p)}`)).toContain(
				`${String(route?.m)} ${normalise(String(route?.p))}`,
			);
		}
	});
});

describe('operation copy follows the n8n UX guidelines', () => {
	it.each(rows.map((row) => [`${row.resource}.${row.operation}`, row]))('%s', (_name, row) => {
		const { option } = row;
		expect(option.action).toMatch(/^[A-Z][a-z]/);
		expect(option.action).not.toMatch(/\b(a|an|the)\b/);
		expect(option.description).toMatch(/^[A-Z]/);
		if (row.operation === 'getAll') expect(option.action).toMatch(/^Get many /);
	});

	it('sorts resources and operations alphabetically', () => {
		const resource = description.properties.find((property) => property.name === 'resource');
		const names = (resource?.options as INodePropertyOptions[]).map((option) => option.name);
		expect(names).toEqual([...names].sort());
		for (const property of operations) {
			const ops = (property.options as INodePropertyOptions[]).map((option) => option.name);
			expect(ops).toEqual([...ops].sort());
		}
	});
});

describe('node description', () => {
	it('is usable as a tool and has a subtitle', () => {
		expect(description.usableAsTool).toBe(true);
		expect(description.subtitle).toBeTruthy();
	});

	it('never sends a base URL of its own (the credential builds it)', () => {
		expect(description.requestDefaults?.baseURL).toBeUndefined();
	});

	it('has a codex file that names this node', () => {
		expect(codex.node).toBe(`n8n-nodes-fluentevent.${description.name}`);
		expect(codex.categories.every((category) => !['trigger', 'output'].includes(category))).toBe(
			true,
		);
	});

	it('starts booleans with "Whether" and placeholders with "e.g."', () => {
		const walk = (properties: INodeProperties[]): INodeProperties[] =>
			properties.flatMap((property) => [
				property,
				...walk(
					((property.options ?? []) as INodeProperties[]).filter(
						(option) => typeof option === 'object' && 'type' in option,
					),
				),
			]);
		for (const property of walk(description.properties)) {
			if (property.type === 'boolean') expect(property.description).toMatch(/^Whether /);
			if (property.placeholder && !['collection', 'fixedCollection'].includes(property.type)) {
				expect(property.placeholder).toMatch(/^e\.g\. /);
			}
		}
	});
});
