import { McpServer } from 'tmcp';
import { ValibotJsonSchemaAdapter } from '@tmcp/adapter-valibot';
import { HttpTransport } from '@tmcp/transport-http';
import * as v from 'valibot';
import { tool } from 'tmcp/utils';
import { serve } from 'srvx';
import { readFileSync } from 'node:fs';

const adapter = new ValibotJsonSchemaAdapter();

const server = new McpServer(
	{
		name: 'iframe-reproduction-server',
		version: '1.0.0',
		description: 'MCP server for cross-origin iframe bug reproduction',
	},
	{
		adapter,
		capabilities: {
			tools: { listChanged: true },
			resources: { listChanged: true },
		},
	},
);

// Read the HTML content for the UI resource
const appHtml = readFileSync(new URL('./app.html', import.meta.url), 'utf-8');
const nestedHtml = readFileSync(new URL('./nested.html', import.meta.url), 'utf-8');

// Define a UI resource (MCP Apps spec)
server.resource(
	{
		name: 'iframe-test-app',
		description: 'MCP App that tests cross-origin iframe communication',
		uri: 'ui://iframe-reproduction-server/iframe-test-app',
		mimeType: 'text/html;profile=mcp-app',
	},
	async (uri) => ({
		contents: [
			{
				uri,
				mimeType: 'text/html;profile=mcp-app',
				text: appHtml,
				_meta: {
					ui: {
						prefersBorder: true,
						domain: 'http://localhost:3000',
						csp: {
							connectDomains: ['http://localhost:3000'],
							resourceDomains: ['http://localhost:3000'],
							frameDomains: ['http://localhost:3000'],
							baseUriDomains: ['http://localhost:3000'],
						},
					},
				},
			},
		],
	}),
);

// Define a tool that returns a UI resource
server.tool(
	{
		name: 'show-example',
		description: 'Shows the iframe test MCP App',
		schema: v.object({
			message: v.pipe(v.string(), v.title('Message'), v.description('Message to display')),
		}),
		_meta: {
			ui: {
				resourceUri: 'ui://iframe-reproduction-server/iframe-test-app',
			},
		},
	},
	async ({ message }) => {
		return tool.text(message || 'Hello from the MCP App!');
	},
);

// Create HTTP transport
const transport = new HttpTransport(server, {
	path: '/mcp',
});

// Start server using srvx for cross-runtime compatibility
serve({
	port: 3000,
	async fetch(req) {
		const url = new URL(req.url);

		// Serve nested.html for cross-origin iframe testing
		if (url.pathname === '/nested.html') {
			return new Response(nestedHtml, {
				headers: {
					'Content-Type': 'text/html',
					// Allow cross-origin requests from the VS Code webview
					'Access-Control-Allow-Origin': '*',
				},
			});
		}

		const response = await transport.respond(req);
		if (response === null) {
			return new Response('Not Found', { status: 404 });
		}
		return response;
	},
});

console.log('MCP HTTP server listening on http://localhost:3000/mcp');
