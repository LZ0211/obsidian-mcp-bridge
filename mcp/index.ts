#!/usr/bin/env node

// index.ts - MCP Server 主入口

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError
} from '@modelcontextprotocol/sdk/types.js';
import { resolve, join, dirname } from 'path';
import { mkdir, readdir, access, readFile, writeFile, unlink, rmdir, rename } from 'node:fs/promises';
import { basename } from 'path';
import * as yaml from 'js-yaml';
import { FileSystemService } from './filesystem.js';
import { SearchService } from './search.js';
import { PathFilter } from './pathfilter.js';
import { ObsidianCLI } from './cli.js';
import { AnalyticsEngine } from './analytics.js';

class ObsidianMcpServer {
  private server: Server;
  private fileSystem: FileSystemService;
  private searchService: SearchService;
  private cli: ObsidianCLI;
  private analytics: AnalyticsEngine;

  constructor() {
    const vaultPath = process.env.OBSIDIAN_VAULT_PATH || resolve('./vault');
    const pathFilter = new PathFilter();
    this.fileSystem = new FileSystemService(vaultPath);
    this.searchService = new SearchService(vaultPath, pathFilter);
    this.cli = new ObsidianCLI(vaultPath, pathFilter);
    this.analytics = new AnalyticsEngine(vaultPath, pathFilter);

    this.server = new Server({
      name: 'obsidian-mcp-server',
      version: '2.0.0',
    }, {
      capabilities: { tools: {} },
    });

    this.setupToolHandlers();
    this.setupErrorHandling();
  }

  private setupErrorHandling() {
    this.server.onerror = (error) => console.error('[MCP Error]', error);
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'list_notes',
            description: 'List all notes in the Obsidian vault',
            inputSchema: {
              type: 'object',
              properties: {
                folder: { type: 'string', description: 'Folder path within the vault (optional)' }
              },
            },
          },
          {
            name: 'delete_note',
            description: 'Delete a note from the Obsidian vault',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the note' },
                confirmPath: { type: 'string', description: 'Confirm path (must match path)' }
              },
              required: ['path', 'confirmPath'],
            },
          },
          {
            name: 'read_note',
            description: 'Read the content of a note. Supports Dataview syntax processing.',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the note' },
                processDataview: { type: 'boolean', description: 'Process Dataview blocks and inline expressions', default: false }
              },
              required: ['path'],
            },
          },
          {
            name: 'create_note',
            description: 'Create a new note',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path for the note' },
                content: { type: 'string', description: 'Content' },
                frontmatter: { type: 'object', description: 'Frontmatter object' }
              },
              required: ['path', 'content'],
            },
          },
          {
            name: 'search_vault',
            description: 'Search content in the vault with BM25 ranking',
            inputSchema: {
              type: 'object',
              properties: {
                query: { type: 'string', description: 'Search query' },
                limit: { type: 'number', description: 'Max results', default: 5 },
                searchContent: { type: 'boolean', description: 'Search in content', default: true },
                searchFrontmatter: { type: 'boolean', description: 'Search in frontmatter', default: false },
                caseSensitive: { type: 'boolean', description: 'Case sensitive search', default: false }
              },
              required: ['query'],
            },
          },
          {
            name: 'move_note',
            description: 'Move or rename a note',
            inputSchema: {
              type: 'object',
              properties: {
                oldPath: { type: 'string', description: 'Current path' },
                newPath: { type: 'string', description: 'New path' },
                overwrite: { type: 'boolean', description: 'Overwrite if exists', default: false }
              },
              required: ['oldPath', 'newPath'],
            },
          },
          {
            name: 'manage_folder',
            description: 'Create, rename, move, or delete a folder',
            inputSchema: {
              type: 'object',
              properties: {
                operation: { type: 'string', enum: ['create', 'rename', 'move', 'delete'], description: 'Operation' },
                path: { type: 'string', description: 'Path to folder' },
                newPath: { type: 'string', description: 'New path (for rename/move)' }
              },
              required: ['operation', 'path'],
            },
          },
          {
            name: 'update_note',
            description: 'Update note with precise text replacement',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to note' },
                oldString: { type: 'string', description: 'Text to replace' },
                newString: { type: 'string', description: 'Replacement text' },
                replaceAll: { type: 'boolean', description: 'Replace all occurrences', default: false }
              },
              required: ['path', 'oldString', 'newString'],
            },
          },
          {
            name: 'read_multiple_notes',
            description: 'Read multiple notes simultaneously',
            inputSchema: {
              type: 'object',
              properties: {
                paths: { type: 'array', items: { type: 'string' }, description: 'Array of note paths' },
                includeContent: { type: 'boolean', default: true },
                includeFrontmatter: { type: 'boolean', default: true }
              },
              required: ['paths'],
            },
          },
          {
            name: 'add_tags',
            description: 'Add tags to a note',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to note' },
                tags: { type: 'array', items: { type: 'string' }, description: 'Tags to add' }
              },
              required: ['path', 'tags'],
            },
          },
          {
            name: 'list_tags',
            description: 'List all tags with usage count',
            inputSchema: {
              type: 'object',
              properties: {
                sortBy: { type: 'string', enum: ['name', 'count'], default: 'count' },
                limit: { type: 'number', default: 100 }
              },
            },
          },
          {
            name: 'search_by_tags',
            description: 'Search notes by tags',
            inputSchema: {
              type: 'object',
              properties: {
                tags: { type: 'array', items: { type: 'string' }, description: 'Tags to search' },
                operator: { type: 'string', enum: ['AND', 'OR'], default: 'AND' }
              },
              required: ['tags'],
            },
          },
          {
            name: 'create_template',
            description: 'Create a template',
            inputSchema: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Template name' },
                content: { type: 'string', description: 'Template content' }
              },
              required: ['name', 'content'],
            },
          },
          {
            name: 'list_templates',
            description: 'List all templates',
            inputSchema: { type: 'object', properties: {} },
          },
          {
            name: 'apply_template',
            description: 'Apply a template to create a note',
            inputSchema: {
              type: 'object',
              properties: {
                templateName: { type: 'string', description: 'Template name' },
                notePath: { type: 'string', description: 'Path for new note' },
                variables: { type: 'object', description: 'Variable values' }
              },
              required: ['templateName', 'notePath'],
            },
          },
          {
            name: 'delete_template',
            description: 'Delete a template',
            inputSchema: {
              type: 'object',
              properties: { name: { type: 'string', description: 'Template name' } },
              required: ['name'],
            },
          },
          {
            name: 'vault_stats',
            description: 'Get vault statistics',
            inputSchema: { type: 'object', properties: {} },
          },
          {
            name: 'patch_note',
            description: 'Patch note with string replacement',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to note' },
                oldString: { type: 'string', description: 'String to find' },
                newString: { type: 'string', description: 'Replacement string' },
                replaceAll: { type: 'boolean', default: false }
              },
              required: ['path', 'oldString', 'newString'],
            },
          },
          {
            name: 'list_bases',
            description: 'List all Bases (.base files) in the vault',
            inputSchema: {
              type: 'object',
              properties: {
                folder: { type: 'string', description: 'Folder path within the vault (optional)' }
              },
            },
          },
          {
            name: 'read_base',
            description: 'Execute a Base file and return rendered Markdown. Supports filters, formulas, and views.',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the .base file' },
                embeddingFilePath: { type: 'string', description: 'Path to the embedding file for "this" reference (optional)' }
              },
              required: ['path'],
            },
          },
          {
            name: 'create_base',
            description: 'Create a new Base file',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path for the .base file (should end with .base)' },
                config: { 
                  type: 'object', 
                  description: 'Base configuration including filters, formulas, properties, summaries, and views'
                }
              },
              required: ['path', 'config'],
            },
          },
          {
            name: 'cli_vault',
            description: 'CLI: Get vault information (obsidian vault)',
            inputSchema: {
              type: 'object',
              properties: {}
            },
          },
          {
            name: 'cli_files',
            description: 'CLI: List files in vault (obsidian files)',
            inputSchema: {
              type: 'object',
              properties: {
                folder: { type: 'string', description: 'Filter by folder' },
                ext: { type: 'string', description: 'Filter by extension' },
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_folders',
            description: 'CLI: List folders in vault (obsidian folders)',
            inputSchema: {
              type: 'object',
              properties: {
                folder: { type: 'string', description: 'Filter by parent folder' },
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_file',
            description: 'CLI: Get file information (obsidian file)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' }
              }
            },
          },
          {
            name: 'cli_create',
            description: 'CLI: Create a new file (obsidian create)',
            inputSchema: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                content: { type: 'string', description: 'Initial content' },
                template: { type: 'string', description: 'Template name' },
                overwrite: { type: 'boolean', description: 'Overwrite if exists' }
              }
            },
          },
          {
            name: 'cli_read',
            description: 'CLI: Read file content (obsidian read)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' }
              }
            },
          },
          {
            name: 'cli_append',
            description: 'CLI: Append content to file (obsidian append)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                content: { type: 'string', description: 'Content to append' },
                inline: { type: 'boolean', description: 'Append without newline' }
              },
              required: ['content']
            },
          },
          {
            name: 'cli_prepend',
            description: 'CLI: Prepend content to file after frontmatter (obsidian prepend)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                content: { type: 'string', description: 'Content to prepend' },
                inline: { type: 'boolean', description: 'Prepend without newline' }
              },
              required: ['content']
            },
          },
          {
            name: 'cli_move',
            description: 'CLI: Move or rename a file (obsidian move)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                to: { type: 'string', description: 'Destination path (required)' }
              },
              required: ['to']
            },
          },
          {
            name: 'cli_rename',
            description: 'CLI: Rename a file (obsidian rename)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                name: { type: 'string', description: 'New file name (required)' }
              },
              required: ['name']
            },
          },
          {
            name: 'cli_delete',
            description: 'CLI: Delete a file (obsidian delete)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                permanent: { type: 'boolean', description: 'Delete permanently (skip trash)' }
              }
            },
          },
          {
            name: 'cli_search',
            description: 'CLI: Search vault for text (obsidian search)',
            inputSchema: {
              type: 'object',
              properties: {
                query: { type: 'string', description: 'Search query (required)' },
                path: { type: 'string', description: 'Limit to folder' },
                limit: { type: 'number', description: 'Max files' },
                case: { type: 'boolean', description: 'Case sensitive' },
                total: { type: 'boolean', description: 'Return count only' }
              },
              required: ['query']
            },
          },
          {
            name: 'cli_search_context',
            description: 'CLI: Search with matching line context (obsidian search:context)',
            inputSchema: {
              type: 'object',
              properties: {
                query: { type: 'string', description: 'Search query (required)' },
                path: { type: 'string', description: 'Limit to folder' },
                limit: { type: 'number', description: 'Max files' },
                case: { type: 'boolean', description: 'Case sensitive' }
              },
              required: ['query']
            },
          },
          {
            name: 'cli_tags',
            description: 'CLI: List tags in vault (obsidian tags)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'Show tags for specific file' },
                path: { type: 'string', description: 'Show tags for specific path' },
                sort: { type: 'string', enum: ['name', 'count'], description: 'Sort by name or count' },
                counts: { type: 'boolean', description: 'Include tag counts' },
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_tasks',
            description: 'CLI: List tasks in vault (obsidian tasks)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'Filter by file' },
                path: { type: 'string', description: 'Filter by path' },
                status: { type: 'string', description: 'Filter by status character' },
                done: { type: 'boolean', description: 'Show completed tasks' },
                todo: { type: 'boolean', description: 'Show incomplete tasks' },
                total: { type: 'boolean', description: 'Return count only' },
                daily: { type: 'boolean', description: 'Show tasks from daily note' }
              }
            },
          },
          {
            name: 'cli_task',
            description: 'CLI: Show or update a task (obsidian task)',
            inputSchema: {
              type: 'object',
              properties: {
                ref: { type: 'string', description: 'Task reference (path:line)' },
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                line: { type: 'number', description: 'Line number' },
                status: { type: 'string', description: 'Set status character' },
                toggle: { type: 'boolean', description: 'Toggle task status' },
                done: { type: 'boolean', description: 'Mark as done' },
                todo: { type: 'boolean', description: 'Mark as todo' }
              }
            },
          },
          {
            name: 'cli_daily',
            description: 'CLI: Get daily note path (obsidian daily)',
            inputSchema: {
              type: 'object',
              properties: {}
            },
          },
          {
            name: 'cli_daily_append',
            description: 'CLI: Append to daily note (obsidian daily:append)',
            inputSchema: {
              type: 'object',
              properties: {
                content: { type: 'string', description: 'Content to append (required)' },
                inline: { type: 'boolean', description: 'Append without newline' }
              },
              required: ['content']
            },
          },
          {
            name: 'cli_properties',
            description: 'CLI: List properties in vault (obsidian properties)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'Show properties for file' },
                path: { type: 'string', description: 'Show properties for path' },
                name: { type: 'string', description: 'Get specific property' },
                total: { type: 'boolean', description: 'Return count only' },
                counts: { type: 'boolean', description: 'Include occurrence counts' }
              }
            },
          },
          {
            name: 'cli_property_set',
            description: 'CLI: Set a property (obsidian property:set)',
            inputSchema: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Property name (required)' },
                value: { type: 'string', description: 'Property value (required)' },
                type: { type: 'string', enum: ['text', 'list', 'number', 'checkbox', 'date', 'datetime'], description: 'Property type' },
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' }
              },
              required: ['name', 'value']
            },
          },
          {
            name: 'cli_property_remove',
            description: 'CLI: Remove a property (obsidian property:remove)',
            inputSchema: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Property name (required)' },
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' }
              },
              required: ['name']
            },
          },
          {
            name: 'cli_outline',
            description: 'CLI: Show file outline/headings (obsidian outline)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                format: { type: 'string', enum: ['tree', 'md', 'json'], description: 'Output format' },
                total: { type: 'boolean', description: 'Return heading count only' }
              }
            },
          },
          {
            name: 'cli_links',
            description: 'CLI: List outgoing links (obsidian links)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_backlinks',
            description: 'CLI: List backlinks (obsidian backlinks)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_orphans',
            description: 'CLI: List files with no incoming links (obsidian orphans)',
            inputSchema: {
              type: 'object',
              properties: {
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_deadends',
            description: 'CLI: List files with no outgoing links (obsidian deadends)',
            inputSchema: {
              type: 'object',
              properties: {
                total: { type: 'boolean', description: 'Return count only' }
              }
            },
          },
          {
            name: 'cli_unresolved',
            description: 'CLI: List unresolved links (obsidian unresolved)',
            inputSchema: {
              type: 'object',
              properties: {
                total: { type: 'boolean', description: 'Return count only' },
                counts: { type: 'boolean', description: 'Include occurrence counts' }
              }
            },
          },
          {
            name: 'cli_wordcount',
            description: 'CLI: Count words and characters (obsidian wordcount)',
            inputSchema: {
              type: 'object',
              properties: {
                file: { type: 'string', description: 'File name' },
                path: { type: 'string', description: 'File path' },
                words: { type: 'boolean', description: 'Return word count only' },
                characters: { type: 'boolean', description: 'Return character count only' }
              }
            },
          },
          // Analytics tools
          {
            name: 'extract_keywords',
            description: 'Extract keywords from a note using TF-IDF algorithm',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the note (required)' },
                maxKeywords: { type: 'number', description: 'Maximum number of keywords to extract', default: 10 }
              },
              required: ['path']
            },
          },
          {
            name: 'generate_summary',
            description: 'Generate a summary of note content',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the note (required)' },
                maxSentences: { type: 'number', description: 'Maximum number of sentences in summary', default: 3 }
              },
              required: ['path']
            },
          },
          {
            name: 'suggest_tags',
            description: 'Suggest tags for a note based on content analysis',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the note (required)' },
                maxTags: { type: 'number', description: 'Maximum number of tags to suggest', default: 5 }
              },
              required: ['path']
            },
          },
          {
            name: 'find_similar_notes',
            description: 'Find notes with similar content using cosine similarity',
            inputSchema: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Path to the reference note (required)' },
                threshold: { type: 'number', description: 'Similarity threshold (0-1)', default: 0.3 },
                maxResults: { type: 'number', description: 'Maximum number of similar notes to return', default: 5 }
              },
              required: ['path']
            },
          },
          {
            name: 'analyze_note_relationships',
            description: 'Analyze relationships between notes based on links and references',
            inputSchema: {
              type: 'object',
              properties: {
                includeBacklinks: { type: 'boolean', description: 'Include backlink analysis', default: true },
                includeTagRelations: { type: 'boolean', description: 'Include tag-based relationships', default: true }
              }
            },
          },
          {
            name: 'generate_knowledge_graph',
            description: 'Generate knowledge graph data for visualization',
            inputSchema: {
              type: 'object',
              properties: {
                format: { type: 'string', enum: ['json', 'cytoscape'], description: 'Output format', default: 'json' },
                includeOrphans: { type: 'boolean', description: 'Include orphan nodes', default: true }
              }
            },
          },
          {
            name: 'find_orphan_notes',
            description: 'Find notes that have no incoming or outgoing links',
            inputSchema: {
              type: 'object',
              properties: {
                excludeTagged: { type: 'boolean', description: 'Exclude notes that only have tags', default: false }
              }
            },
          },
          {
            name: 'suggest_connections',
            description: 'Suggest potential connections between notes based on content similarity',
            inputSchema: {
              type: 'object',
              properties: {
                threshold: { type: 'number', description: 'Similarity threshold for suggestions', default: 0.4 },
                maxSuggestions: { type: 'number', description: 'Maximum number of suggestions', default: 10 }
              }
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'list_notes':
            return await this.handleListNotes(args);
          case 'delete_note':
            return await this.handleDeleteNote(args);
          case 'read_note':
            return await this.handleReadNote(args);
          case 'create_note':
            return await this.handleCreateNote(args);
          case 'search_vault':
            return await this.handleSearchVault(args);
          case 'move_note':
            return await this.handleMoveNote(args);
          case 'manage_folder':
            return await this.handleManageFolder(args);
          case 'update_note':
            return await this.handleUpdateNote(args);
          case 'read_multiple_notes':
            return await this.handleReadMultipleNotes(args);
          case 'add_tags':
            return await this.handleAddTags(args);
          case 'list_tags':
            return await this.handleListTags(args);
          case 'search_by_tags':
            return await this.handleSearchByTags(args);
          case 'create_template':
            return await this.handleCreateTemplate(args);
          case 'list_templates':
            return await this.handleListTemplates(args);
          case 'apply_template':
            return await this.handleApplyTemplate(args);
          case 'delete_template':
            return await this.handleDeleteTemplate(args);
          case 'vault_stats':
            return await this.handleVaultStats(args);
          case 'patch_note':
            return await this.handlePatchNote(args);
          case 'list_bases':
            return await this.handleListBases(args);
          case 'read_base':
            return await this.handleReadBase(args);
          case 'create_base':
            return await this.handleCreateBase(args);
          // CLI commands
          case 'cli_vault':
            return await this.handleCliVault(args);
          case 'cli_files':
            return await this.handleCliFiles(args);
          case 'cli_folders':
            return await this.handleCliFolders(args);
          case 'cli_file':
            return await this.handleCliFile(args);
          case 'cli_create':
            return await this.handleCliCreate(args);
          case 'cli_read':
            return await this.handleCliRead(args);
          case 'cli_append':
            return await this.handleCliAppend(args);
          case 'cli_prepend':
            return await this.handleCliPrepend(args);
          case 'cli_move':
            return await this.handleCliMove(args);
          case 'cli_rename':
            return await this.handleCliRename(args);
          case 'cli_delete':
            return await this.handleCliDelete(args);
          case 'cli_search':
            return await this.handleCliSearch(args);
          case 'cli_search_context':
            return await this.handleCliSearchContext(args);
          case 'cli_tags':
            return await this.handleCliTags(args);
          case 'cli_tasks':
            return await this.handleCliTasks(args);
          case 'cli_task':
            return await this.handleCliTask(args);
          case 'cli_daily':
            return await this.handleCliDaily(args);
          case 'cli_daily_append':
            return await this.handleCliDailyAppend(args);
          case 'cli_properties':
            return await this.handleCliProperties(args);
          case 'cli_property_set':
            return await this.handleCliPropertySet(args);
          case 'cli_property_remove':
            return await this.handleCliPropertyRemove(args);
          case 'cli_outline':
            return await this.handleCliOutline(args);
          case 'cli_links':
            return await this.handleCliLinks(args);
          case 'cli_backlinks':
            return await this.handleCliBacklinks(args);
          case 'cli_orphans':
            return await this.handleCliOrphans(args);
          case 'cli_deadends':
            return await this.handleCliDeadends(args);
          case 'cli_unresolved':
            return await this.handleCliUnresolved(args);
          case 'cli_wordcount':
            return await this.handleCliWordcount(args);
          // Analytics tools
          case 'extract_keywords':
            return await this.handleExtractKeywords(args);
          case 'generate_summary':
            return await this.handleGenerateSummary(args);
          case 'suggest_tags':
            return await this.handleSuggestTags(args);
          case 'find_similar_notes':
            return await this.handleFindSimilarNotes(args);
          case 'analyze_note_relationships':
            return await this.handleAnalyzeNoteRelationships(args);
          case 'generate_knowledge_graph':
            return await this.handleGenerateKnowledgeGraph(args);
          case 'find_orphan_notes':
            return await this.handleFindOrphanNotes(args);
          case 'suggest_connections':
            return await this.handleSuggestConnections(args);
          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new McpError(ErrorCode.InternalError, `Tool execution failed: ${errorMessage}`);
      }
    });
  }

  // Tool Handlers
  private async handleListNotes(args: any) {
    const files = await this.fileSystem.listVaultFiles(args?.folder);
    return { content: [{ type: 'text', text: `Found ${files.length} notes:\n${files.join('\n')}` }] };
  }

  private async handleDeleteNote(args: any) {
    if (!args?.path || !args?.confirmPath) {
      throw new Error('Path and confirmPath are required');
    }
    const result = await this.fileSystem.deleteNote({ path: args.path, confirmPath: args.confirmPath });
    return { content: [{ type: 'text', text: result.message }] };
  }

  private async handleReadNote(args: any) {
    if (!args?.path) {
      throw new Error('Path is required');
    }

    const note = await this.fileSystem.readNote(args.path, args?.processDataview === true);
    let output = '';

    if (Object.keys(note.frontmatter).length > 0) {
      output += '---\n';
      for (const [key, value] of Object.entries(note.frontmatter)) {
        output += `${key}: ${JSON.stringify(value)}\n`;
      }
      output += '---\n\n';
    }

    output += note.content;

    return { content: [{ type: 'text', text: output }] };
  }

  private async handleCreateNote(args: any) {
    if (!args?.path || args?.content === undefined) {
      throw new Error('Path and content are required');
    }
    await this.fileSystem.writeNote({
      path: args.path,
      content: args.content,
      frontmatter: args.frontmatter,
      mode: 'overwrite'
    });
    return { content: [{ type: 'text', text: `Created note: ${args.path}` }] };
  }

  private async handleSearchVault(args: any) {
    if (!args?.query) {
      throw new Error('Query is required');
    }
    const results = await this.searchService.search({
      query: args.query,
      limit: args.limit,
      searchContent: args.searchContent,
      searchFrontmatter: args.searchFrontmatter,
      caseSensitive: args.caseSensitive
    });
    return { content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] };
  }

  private async handleMoveNote(args: any) {
    if (!args?.oldPath || !args?.newPath) {
      throw new Error('oldPath and newPath are required');
    }
    const result = await this.fileSystem.moveNote({
      oldPath: args.oldPath,
      newPath: args.newPath,
      overwrite: args.overwrite
    });
    return { content: [{ type: 'text', text: result.message }] };
  }

  private async handleManageFolder(args: any) {
    if (!args?.operation || !args?.path) {
      throw new Error('Operation and path are required');
    }

    const vaultPath = this.fileSystem.getVaultPath();
    const folderPath = resolve(join(vaultPath, args.path));

    switch (args.operation) {
      case 'create':
        await mkdir(folderPath, { recursive: true });
        return { content: [{ type: 'text', text: `Created folder: ${args.path}` }] };
      case 'delete':
        await rmdir(folderPath, { recursive: true });
        return { content: [{ type: 'text', text: `Deleted folder: ${args.path}` }] };
      case 'rename':
      case 'move':
        if (!args?.newPath) throw new Error('newPath is required');
        const newFolderPath = resolve(join(vaultPath, args.newPath));
        await rename(folderPath, newFolderPath);
        return { content: [{ type: 'text', text: `Moved folder to: ${args.newPath}` }] };
      default:
        throw new Error(`Unknown operation: ${args.operation}`);
    }
  }

  private async handleUpdateNote(args: any) {
    if (!args?.path || !args?.oldString || args?.newString === undefined) {
      throw new Error('path, oldString, and newString are required');
    }
    const result = await this.fileSystem.patchNote({
      path: args.path,
      oldString: args.oldString,
      newString: args.newString,
      replaceAll: args.replaceAll
    });
    return { content: [{ type: 'text', text: result.message }] };
  }

  private async handleReadMultipleNotes(args: any) {
    if (!args?.paths || !Array.isArray(args.paths)) {
      throw new Error('Paths array is required');
    }
    const result = await this.fileSystem.readMultipleNotes({
      paths: args.paths,
      includeContent: args.includeContent,
      includeFrontmatter: args.includeFrontmatter
    });
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }

  private async handleAddTags(args: any) {
    if (!args?.path || !args?.tags) {
      throw new Error('Path and tags are required');
    }
    const result = await this.fileSystem.manageTags({
      path: args.path,
      operation: 'add',
      tags: args.tags
    });
    return { content: [{ type: 'text', text: result.message || 'Tags added' }] };
  }

  private async handleListTags(args: any) {
    const files = await this.fileSystem.listVaultFiles();
    const tagCount = new Map<string, number>();

    for (const file of files.slice(0, 100)) {
      try {
        const result = await this.fileSystem.manageTags({ path: file, operation: 'list', tags: [] });
        if (result.success) {
          result.tags.forEach(tag => {
            tagCount.set(tag, (tagCount.get(tag) || 0) + 1);
          });
        }
      } catch (e) { }
    }

    let sorted = Array.from(tagCount.entries());
    if (args?.sortBy === 'name') {
      sorted.sort((a, b) => a[0].localeCompare(b[0]));
    } else {
      sorted.sort((a, b) => b[1] - a[1]);
    }

    const limit = args?.limit || 100;
    sorted = sorted.slice(0, limit);

    const tagList = sorted.map(([tag, count]) => `${tag} (${count})`).join('\n');
    return { content: [{ type: 'text', text: `Tags:\n${tagList}` }] };
  }

  private async handleSearchByTags(args: any) {
    if (!args?.tags) {
      throw new Error('Tags are required');
    }
    const files = await this.fileSystem.listVaultFiles();
    const results: string[] = [];
    const searchTags = args.tags.map((t: string) => t.startsWith('#') ? t.slice(1) : t);

    for (const file of files) {
      try {
        const result = await this.fileSystem.manageTags({ path: file, operation: 'list', tags: [] });
        if (result.success) {
          const fileTags = result.tags.map((t: string) => t.startsWith('#') ? t.slice(1) : t);
          let matches = false;
          if (args.operator === 'AND') {
            matches = searchTags.every((tag: string) => fileTags.includes(tag));
          } else {
            matches = searchTags.some((tag: string) => fileTags.includes(tag));
          }
          if (matches) results.push(file);
        }
      } catch (e) { }
    }

    return { content: [{ type: 'text', text: `Found ${results.length} notes:\n${results.join('\n')}` }] };
  }

  private async handleCreateTemplate(args: any) {
    if (!args?.name || !args?.content) {
      throw new Error('Name and content are required');
    }
    const templatesPath = this.fileSystem.getTemplatesPath();
    await mkdir(templatesPath, { recursive: true });
    const templatePath = join(templatesPath, args.name + '.json');

    try {
      await access(templatePath);
      throw new Error(`Template ${args.name} already exists`);
    } catch (error: any) {
      if (error.code !== 'ENOENT') throw error;
    }

    const template = {
      name: args.name,
      content: args.content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await writeFile(templatePath, JSON.stringify(template, null, 2), 'utf-8');
    return { content: [{ type: 'text', text: `Created template: ${args.name}` }] };
  }

  private async handleListTemplates(args: any) {
    const templatesPath = this.fileSystem.getTemplatesPath();
    try {
      await access(templatesPath);
    } catch {
      return { content: [{ type: 'text', text: 'No templates found' }] };
    }

    const files = await readdir(templatesPath);
    const templates = files.filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
    return { content: [{ type: 'text', text: `Templates:\n${templates.join('\n')}` }] };
  }

  private async handleApplyTemplate(args: any) {
    if (!args?.templateName || !args?.notePath) {
      throw new Error('templateName and notePath are required');
    }
    const templatesPath = this.fileSystem.getTemplatesPath();
    const templatePath = join(templatesPath, args.templateName + '.json');

    let templateData;
    try {
      templateData = JSON.parse(await readFile(templatePath, 'utf-8'));
    } catch {
      throw new Error(`Template ${args.templateName} not found`);
    }

    let content = templateData.content;
    const variables = args.variables || {};
    const now = new Date();

    const predefinedVars = {
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0],
      datetime: now.toISOString(),
      year: now.getFullYear().toString(),
      month: String(now.getMonth() + 1).padStart(2, '0'),
      day: String(now.getDate()).padStart(2, '0'),
      title: basename(args.notePath, '.md')
    };

    const allVars = { ...predefinedVars, ...variables };

    for (const [key, value] of Object.entries(allVars)) {
      const regex = new RegExp('\\{\\{' + key + '\\}\\}', 'g');
      content = content.replace(regex, String(value));
    }

    await this.fileSystem.writeNote({
      path: args.notePath,
      content,
      mode: 'overwrite'
    });

    return { content: [{ type: 'text', text: `Applied template to: ${args.notePath}` }] };
  }

  private async handleDeleteTemplate(args: any) {
    if (!args?.name) {
      throw new Error('Template name is required');
    }
    const templatesPath = this.fileSystem.getTemplatesPath();
    const templatePath = join(templatesPath, args.name + '.json');
    await unlink(templatePath);
    return { content: [{ type: 'text', text: `Deleted template: ${args.name}` }] };
  }

  private async handleVaultStats(args: any) {
    const stats = await this.fileSystem.getVaultStats();
    return { content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }] };
  }

  private async handlePatchNote(args: any) {
    if (!args?.path || !args?.oldString || args?.newString === undefined) {
      throw new Error('path, oldString, and newString are required');
    }
    const result = await this.fileSystem.patchNote({
      path: args.path,
      oldString: args.oldString,
      newString: args.newString,
      replaceAll: args.replaceAll
    });
    return { content: [{ type: 'text', text: result.message }] };
  }

  // Base handlers
  private async handleListBases(args: any) {
    const files = await this.fileSystem.listBaseFiles(args?.folder);
    return { content: [{ type: 'text', text: `Found ${files.length} bases:\n${files.join('\n')}` }] };
  }

  private async handleReadBase(args: any) {
    if (!args?.path) {
      throw new Error('Path is required');
    }
    const output = await this.fileSystem.executeBaseFile(args.path, args?.embeddingFilePath);
    return { content: [{ type: 'text', text: output }] };
  }

  private async handleCreateBase(args: any) {
    if (!args?.path || !args?.config) {
      throw new Error('Path and config are required');
    }
    
    // Ensure path ends with .base
    let basePath = args.path;
    if (!basePath.endsWith('.base')) {
      basePath += '.base';
    }
    
    // Convert config object to YAML
    const content = yaml.dump(args.config);
    
    await this.fileSystem.writeNote({
      path: basePath,
      content,
      mode: 'overwrite'
    });
    
    return { content: [{ type: 'text', text: `Created base: ${basePath}` }] };
  }

  // CLI handlers
  private async handleCliVault(_args: any) {
    const result = await this.cli.vault();
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliFiles(args: any) {
    const result = await this.cli.files({
      folder: args?.folder,
      ext: args?.ext,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliFolders(args: any) {
    const result = await this.cli.folders({
      folder: args?.folder,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliFile(args: any) {
    const result = await this.cli.file({
      file: args?.file,
      path: args?.path
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliCreate(args: any) {
    const result = await this.cli.create({
      name: args?.name,
      path: args?.path,
      content: args?.content,
      template: args?.template,
      overwrite: args?.overwrite
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliRead(args: any) {
    const result = await this.cli.read({
      file: args?.file,
      path: args?.path
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliAppend(args: any) {
    if (!args?.content) {
      throw new Error('content is required');
    }
    const result = await this.cli.append({
      file: args?.file,
      path: args?.path,
      content: args.content,
      inline: args?.inline
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliPrepend(args: any) {
    if (!args?.content) {
      throw new Error('content is required');
    }
    const result = await this.cli.prepend({
      file: args?.file,
      path: args?.path,
      content: args.content,
      inline: args?.inline
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliMove(args: any) {
    if (!args?.to) {
      throw new Error('to is required');
    }
    const result = await this.cli.move({
      file: args?.file,
      path: args?.path,
      to: args.to
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliRename(args: any) {
    if (!args?.name) {
      throw new Error('name is required');
    }
    const result = await this.cli.rename({
      file: args?.file,
      path: args?.path,
      name: args.name
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliDelete(args: any) {
    const result = await this.cli.delete({
      file: args?.file,
      path: args?.path,
      permanent: args?.permanent
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliSearch(args: any) {
    if (!args?.query) {
      throw new Error('query is required');
    }
    const result = await this.cli.search({
      query: args.query,
      path: args?.path,
      limit: args?.limit,
      case: args?.case,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliSearchContext(args: any) {
    if (!args?.query) {
      throw new Error('query is required');
    }
    const result = await this.cli.searchContext({
      query: args.query,
      path: args?.path,
      limit: args?.limit,
      case: args?.case
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliTags(args: any) {
    const result = await this.cli.tags({
      file: args?.file,
      path: args?.path,
      sort: args?.sort,
      counts: args?.counts,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliTasks(args: any) {
    const result = await this.cli.tasks({
      file: args?.file,
      path: args?.path,
      status: args?.status,
      done: args?.done,
      todo: args?.todo,
      total: args?.total,
      daily: args?.daily
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliTask(args: any) {
    const result = await this.cli.task({
      ref: args?.ref,
      file: args?.file,
      path: args?.path,
      line: args?.line,
      status: args?.status,
      toggle: args?.toggle,
      done: args?.done,
      todo: args?.todo
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliDaily(_args: any) {
    const result = await this.cli.daily();
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliDailyAppend(args: any) {
    if (!args?.content) {
      throw new Error('content is required');
    }
    const result = await this.cli.dailyAppend({
      content: args.content,
      inline: args?.inline
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliProperties(args: any) {
    const result = await this.cli.properties({
      file: args?.file,
      path: args?.path,
      name: args?.name,
      total: args?.total,
      counts: args?.counts
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliPropertySet(args: any) {
    if (!args?.name || args?.value === undefined) {
      throw new Error('name and value are required');
    }
    const result = await this.cli.propertySet({
      name: args.name,
      value: args.value,
      type: args?.type,
      file: args?.file,
      path: args?.path
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliPropertyRemove(args: any) {
    if (!args?.name) {
      throw new Error('name is required');
    }
    const result = await this.cli.propertyRemove({
      name: args.name,
      file: args?.file,
      path: args?.path
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliOutline(args: any) {
    const result = await this.cli.outline({
      file: args?.file,
      path: args?.path,
      format: args?.format,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliLinks(args: any) {
    const result = await this.cli.links({
      file: args?.file,
      path: args?.path,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliBacklinks(args: any) {
    const result = await this.cli.backlinks({
      file: args?.file,
      path: args?.path,
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliOrphans(args: any) {
    const result = await this.cli.orphans({
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliDeadends(args: any) {
    const result = await this.cli.deadends({
      total: args?.total
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliUnresolved(args: any) {
    const result = await this.cli.unresolved({
      total: args?.total,
      counts: args?.counts
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  private async handleCliWordcount(args: any) {
    const result = await this.cli.wordcount({
      file: args?.file,
      path: args?.path,
      words: args?.words,
      characters: args?.characters
    });
    return { content: [{ type: 'text', text: result.output || result.error || '' }] };
  }

  // Analytics handlers
  private async handleExtractKeywords(args: any) {
    if (!args?.path) {
      throw new Error('path is required');
    }
    const keywords = await this.analytics.extractKeywords(args.path, args?.maxKeywords || 10);
    const output = keywords.map(k => `${k.word} (权重: ${k.score.toFixed(3)})`).join('\n');
    return { content: [{ type: 'text', text: `关键词提取结果：\n${output}` }] };
  }

  private async handleGenerateSummary(args: any) {
    if (!args?.path) {
      throw new Error('path is required');
    }
    const summary = await this.analytics.generateSummary(args.path, args?.maxSentences || 3);
    return { content: [{ type: 'text', text: `内容摘要：\n${summary}` }] };
  }

  private async handleSuggestTags(args: any) {
    if (!args?.path) {
      throw new Error('path is required');
    }
    const tags = await this.analytics.suggestTags(args.path, args?.maxTags || 5);
    const output = tags.map(t => `#${t.tag} (相关度: ${t.relevance.toFixed(3)})`).join('\n');
    return { content: [{ type: 'text', text: `建议标签：\n${output}` }] };
  }

  private async handleFindSimilarNotes(args: any) {
    if (!args?.path) {
      throw new Error('path is required');
    }
    const similar = await this.analytics.findSimilarNotes(
      args.path,
      args?.threshold || 0.3,
      args?.maxResults || 5
    );
    const output = similar.map(n => `${n.path} (相似度: ${n.similarity.toFixed(3)})`).join('\n');
    return { content: [{ type: 'text', text: `相似笔记查找结果：\n${output}` }] };
  }

  private async handleAnalyzeNoteRelationships(args: any) {
    const analysis = await this.analytics.analyzeNoteRelationships(
      args?.includeBacklinks !== false,
      args?.includeTagRelations !== false
    );
    return { content: [{ type: 'text', text: `笔记关系分析结果：\n${JSON.stringify(analysis, null, 2)}` }] };
  }

  private async handleGenerateKnowledgeGraph(args: any) {
    const graph = await this.analytics.generateKnowledgeGraph(
      args?.format || 'json',
      args?.includeOrphans !== false
    );
    return { content: [{ type: 'text', text: `知识图谱数据：\n${JSON.stringify(graph, null, 2)}` }] };
  }

  private async handleFindOrphanNotes(args: any) {
    const orphans = await this.analytics.findOrphanNotes(args?.excludeTagged || false);
    const output = orphans.length === 0 ? '未找到孤立笔记' : orphans.join('\n');
    return { content: [{ type: 'text', text: `孤立笔记查找结果：\n${output}` }] };
  }

  private async handleSuggestConnections(args: any) {
    const suggestions = await this.analytics.suggestConnections(
      args?.threshold || 0.4,
      args?.maxSuggestions || 10
    );
    const output = suggestions
      .map(s => `${s.note1} ↔ ${s.note2} (相似度: ${s.similarity.toFixed(3)}, 原因: ${s.reason})`)
      .join('\n');
    return { content: [{ type: 'text', text: `连接建议：\n${output}` }] };
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Obsidian MCP Server running on stdio');
  }
}

// Run server
const server = new ObsidianMcpServer();
server.run().catch(console.error);
