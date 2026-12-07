#!/usr/bin/env node
/**
 * Entry point. Starts the SAM Agent checks MCP server on stdio.
 * Nothing may be printed to stdout here, because stdout carries the protocol. Log to stderr.
 *
 * Set SAM_AGENT_HOUSE to the path of another house positions file to use your own company's
 * positions in place of house/larkfield.positions.json.
 */
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { DEFAULT_HOUSE_PATH, loadHouse } from "./house.ts";
import { createServer } from "./server.ts";

const house = loadHouse(process.env.SAM_AGENT_HOUSE || DEFAULT_HOUSE_PATH);

void serveStdio(() => createServer(house));
console.error(`SAM Agent checks MCP server running on stdio (house positions: ${house.company})`);
