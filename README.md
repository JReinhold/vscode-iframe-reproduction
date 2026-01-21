# VS Code MCP Apps Cross-Origin Iframe Bug Reproduction

This repository reproduces a bug in VS Code's MCP Apps implementation where cross-origin `postMessage` communication from nested iframes throws an uncaught `SecurityError`.

> **Note:** MCP Apps UI resources are only available in **VS Code Insiders** as of 2026-01-14.

## The Bug

VS Code patches `addEventListener` in MCP App iframes and tries to read `event.source.origin` to filter messages. However, reading `event.source.origin` on a cross-origin source throws a `SecurityError`:

```
Uncaught SecurityError: Failed to read a named property 'origin' from 'Window': 
Blocked a frame with origin "vscode-webview://..." from accessing a cross-origin frame.
```

**Source:** [chatMcpAppModel.ts#L313](https://github.com/microsoft/vscode/blob/27782b41f27761c10b2fd950bd7135b249aeb923/src/vs/workbench/contrib/chat/browser/widget/chatContentParts/toolInvocationParts/chatMcpAppModel.ts#L313)

### The Problem

The patched code does something like:
```javascript
if (event.source.origin === document.location.origin) { ... }
```

But reading `event.source.origin` on a cross-origin frame throws! The fix should either:
1. Wrap this in a try/catch block
2. Use `event.origin` instead of `event.source.origin`

### Why This Matters

MCP Apps may need to embed cross-origin iframes and communicate with them via `postMessage`. This is a common pattern for:
- Embedding third-party widgets
- Loading content from CDNs
- Communicating with sandboxed content

## Screenshots

### Before clicking the button
![Before](./media/before.png)

### After clicking the button (error appears)
![After](./media/after.png)

### DevTools console showing the error
![Console](./media/console.png)

## Reproduction Steps

### 1. Clone and Install

```bash
git clone git@github.com:JReinhold/vscode-iframe-reproduction.git
cd vscode-iframe-reproduction
npm install
```

### 2. Start the MCP Server

```bash
npm start
```

The server will start on `http://localhost:3000/mcp`

### 3. Open in VS Code Insiders

Open this folder in VS Code Insiders. The `.vscode/mcp.json` file is already configured to connect to the local MCP server.

### 4. Call the MCP Tool

In VS Code's GitHub Copilot Chat, ask:

```
Call the show-example tool with message "test"
```

### 5. Trigger the Bug

1. The MCP App loads with a nested iframe from `http://localhost:3000`
2. Click the red **"Send Message to Parent (triggers bug)"** button in the nested iframe
3. Observe the `SecurityError` appear in the error box and in DevTools console

## Environment

Tested with:

```
Version: 1.109.0-insider
Commit: f60f946b1736ae6f26b944f8f5b6ce6270d05405
Date: 2026-01-21T05:54:27.524Z
Electron: 39.2.7
ElectronBuildId: 13098910
Chromium: 142.0.7444.235
Node.js: 22.21.1
V8: 14.2.231.21-electron.0
OS: Darwin arm64 24.5.0
```
