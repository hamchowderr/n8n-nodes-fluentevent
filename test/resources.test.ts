import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { Fluentevent } from '../nodes/Fluentevent/Fluentevent.node';
import { FluenteventTrigger } from '../nodes/FluenteventTrigger/FluenteventTrigger.node';

const properties = new Fluentevent().description.properties;

/** Every property (collection options included) shown for a resource and operation. */
function fieldsFor(resource: string, operation: string): INodeProperties[] {
	return properties
		.filter((property) => {
			const show = property.displayOptions?.show;
			return (
				property.name !== 'operation' &&
				show?.resource?.includes(resource) &&
				show?.operation?.includes(operation)
			);
		})
		.flatMap((property) => [
			property,
			...((property.options ?? []) as INodeProperties[]).filter(
				(option) => typeof option === 'object' && 'type' in option,
			),
		]);
}

function sendOf(resource: string, operation: string, name: string) {
	const field = fieldsFor(resource, operation).find((property) => property.name === name);
	expect(field, `${resource}.${operation} has '${name}'`).toBeDefined();
	return field?.routing?.send;
}

function request(resource: string, operation: string) {
	const ops = properties.find(
		(property) =>
			property.name === 'operation' && property.displayOptions?.show?.resource?.[0] === resource,
	);
	const option = (ops?.options as INodePropertyOptions[]).find((o) => o.value === operation);
	return option?.routing?.request;
}

describe('requests (verified on FluentEvent 1.3.0, 2026-12-06)', () => {
	it.each([
		['calendar', 'update', 'PATCH', '/calendars/{calendarId}'],
		['event', 'create', 'POST', '/events'],
		['event', 'get', 'GET', '/events/{eventId}'],
		['event', 'update', 'PATCH', '/events/{eventId}'],
		['guest', 'create', 'POST', '/events/{eventId}/guests'],
		['guest', 'update', 'PATCH', '/events/{eventId}/guests/{guestId}'],
		['guest', 'updateMany', 'POST', '/events/{eventId}/guests/bulk-action'],
		['guest', 'deleteMany', 'POST', '/events/{eventId}/guests/bulk-action'],
		['report', 'getGuestTrends', 'GET', '/reports/guest-trends'],
		['setting', 'createPage', 'POST', '/settings/create-page'],
		['setting', 'previewEmail', 'GET', '/settings/email-notifications/preview/{emailType}'],
		['setting', 'updateEmailNotifications', 'POST', '/settings/email-notifications'],
		['communityEvent', 'register', 'POST', '/community/events/{eventId}/register'],
		['user', 'getAll', 'GET', '/users'],
	])('%s.%s → %s %s', (resource, operation, method, url) => {
		expect(request(resource, operation)).toMatchObject({ method, url });
	});
});

describe('body and query mapping uses FluentEvent field names', () => {
	it.each([
		['calendar', 'create', 'themeColor', 'body', 'theme_color'],
		['calendar', 'getAll', 'orderBy', 'query', 'order_by'],
		['event', 'create', 'venueType', 'body', 'venue_type'],
		['event', 'create', 'onlineMeetingUrl', 'body', 'online_meeting_url'],
		['event', 'create', 'entryType', 'body', 'entry_type'],
		['event', 'create', 'description', 'body', 'description_md'],
		['event', 'create', 'showGuestCount', 'body', 'show_guest_count'],
		['event', 'getAll', 'calendarId', 'query', 'calendar_id'],
		['event', 'getAll', 'period', 'query', 'period'],
		['guest', 'create', 'sendEmail', 'body', 'send_email'],
		['guest', 'create', 'userId', 'body', 'user_id'],
		['guest', 'update', 'userId', 'body', 'user_id'],
		['guest', 'updateMany', 'status', 'body', 'status'],
		['guest', 'getAll', 'orderType', 'query', 'order_type'],
		['report', 'getGuestTrends', 'startDate', 'query', 'start_date'],
		['user', 'getAll', 'roles', 'query', 'role_in'],
		['setting', 'createPage', 'title', 'body', 'title'],
		['setting', 'updateEmail', 'fromEmail', 'body', 'from_email'],
		['setting', 'updateEmail', 'replyToEmail', 'body', 'reply_to_email'],
		['setting', 'updateEmailNotifications', 'reminderEnabled', 'body', 'reminder_to_guest.enabled'],
		['setting', 'updateEmailNotifications', 'reminderTimes', 'body', 'reminder_to_guest.times'],
		['setting', 'updateEmailNotifications', 'confirmation', 'body', 'registration_confirmation.enabled'],
		['setting', 'updateGeneral', 'pageId', 'body', 'events_page_id'],
		['setting', 'updateGeneral', 'disableEventViewSwitch', 'body', 'disable_event_view_switch'],
		['setting', 'getPages', 'search', 'query', 'search'],
		['communityEvent', 'getAll', 'scope', 'query', 'scope'],
		['communityEvent', 'getPostSlug', 'eventSlug', 'query', 'slug'],
		['communityEvent', 'getPostSlug', 'spaceSlug', 'query', 'space'],
		['communityEvent', 'register', 'status', 'body', 'status'],
	])('%s.%s %s → %s %s', (resource, operation, name, type, property) => {
		expect(sendOf(resource, operation, name)).toMatchObject({ type, property });
	});
});

describe('from version 1.1, optional fields sit in a collection', () => {
	// Choices with a default, switches and paging controls may stay on the form.
	const allowed = new Set(['resource', 'operation', 'returnAll', 'limit', 'output', 'fields', 'event']);
	const v1Only = (property: INodeProperties) =>
		JSON.stringify(property.displayOptions?.show?.['@version'] ?? '') === '[1]';
	it.each([
		['FluentEvent', properties],
		['FluentEvent Trigger', new FluenteventTrigger().description.properties],
	])('%s', (_name, list) => {
		const loose = list.filter(
			(property) =>
				!v1Only(property) &&
				!property.required &&
				!['collection', 'fixedCollection', 'boolean'].includes(property.type) &&
				!allowed.has(property.name),
		);
		expect(loose.map((property) => property.name)).toEqual([]);
	});
});
