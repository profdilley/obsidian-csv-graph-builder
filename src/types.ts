/**
 * Core type definitions for CSV Graph Builder plugin
 */

/**
 * Configuration for mapping a CSV column to note properties
 */
export interface ColumnMapping {
	/** Original CSV column name */
	csvColumn: string;
	/** Key name in YAML frontmatter */
	yamlKey: string;
	/** If true, wrap value in [[]] to create wikilinks */
	createWikilink: boolean;
	/** If true, also include in note body content */
	includeInBody: boolean;
	/** Optional: semantic relationship type (e.g., "works_at", "knows", "related_to") */
	relationshipType?: string;
}

/**
 * Template for importing CSV files with specific column mappings
 */
export interface ImportTemplate {
	/** Unique identifier for the template */
	id: string;
	/** User-friendly name for the template */
	name: string;
	/** CSV column to use as note filename/title */
	titleColumn: string;
	/** Array of column mappings */
	columns: ColumnMapping[];
	/** Default destination folder for created notes */
	destinationFolder: string;
	/** Timestamp when template was created */
	createdAt: number;
	/** Timestamp when template was last updated */
	updatedAt: number;
}

/**
 * Options for importing CSV data
 */
export interface ImportOptions {
	/** Template to use for import */
	template: ImportTemplate;
	/** Target folder for notes (can override template default) */
	destinationFolder: string;
	/** Whether to overwrite existing notes */
	overwriteExisting: boolean;
	/** Whether to handle duplicates by adding suffix */
	handleDuplicates: boolean;
	/** Progress callback function */
	onProgress?: (current: number, total: number) => void;
}

/**
 * Result of CSV parsing operation
 */
export interface CsvParseResult {
	/** Whether parsing was successful */
	success: boolean;
	/** Parsed CSV data as array of objects */
	data: Record<string, string>[];
	/** Column headers from CSV */
	headers: string[];
	/** Any errors encountered during parsing */
	errors: string[];
	/** Preview of first few rows for display */
	preview: Record<string, string>[];
}

/**
 * Preview of a note that will be created
 */
export interface NotePreview {
	/** Filename that will be used */
	filename: string;
	/** YAML frontmatter content */
	frontmatter: Record<string, any>;
	/** Body content of the note */
	body: string;
	/** Full note content (frontmatter + body) */
	fullContent: string;
}

/**
 * Result of note creation operation
 */
export interface NoteCreationResult {
	/** Whether creation was successful */
	success: boolean;
	/** Path of created note */
	notePath?: string;
	/** Error message if creation failed */
	error?: string;
}

/**
 * Plugin settings that persist across sessions
 */
export interface CsvGraphBuilderSettings {
	/** Saved import templates */
	templates: ImportTemplate[];
	/** Default destination folder for imports */
	defaultFolder: string;
	/** Default wikilink format preference */
	wikilinkFormat: 'brackets' | 'brackets_alias';
	/** Whether to show import previews by default */
	showPreviews: boolean;
	/** Maximum number of preview rows to show */
	maxPreviewRows: number;
	/** Last used template ID */
	lastUsedTemplateId?: string;
}

/**
 * Import wizard step enumeration
 */
export enum ImportStep {
	FILE_SELECTION = 1,
	COLUMN_MAPPING = 2,
	IMPORT_OPTIONS = 3,
	PREVIEW_IMPORT = 4
}

/**
 * State for the import modal wizard
 */
export interface ImportWizardState {
	/** Current step in the wizard */
	currentStep: ImportStep;
	/** Selected CSV file content */
	csvContent?: string;
	/** Filename of selected CSV */
	csvFilename?: string;
	/** Parsed CSV data */
	parsedData?: CsvParseResult;
	/** Selected or created template */
	template?: ImportTemplate;
	/** Import options */
	options?: Partial<ImportOptions>;
	/** Whether user is creating a new template */
	isNewTemplate: boolean;
}

/**
 * Utility type for filename sanitization options
 */
export interface FilenameOptions {
	/** Maximum filename length */
	maxLength: number;
	/** Whether to remove special characters */
	removeSpecialChars: boolean;
	/** Whether to use camelCase */
	useCamelCase: boolean;
}

/**
 * Default settings for the plugin
 */
export const DEFAULT_SETTINGS: CsvGraphBuilderSettings = {
	templates: [],
	defaultFolder: '',
	wikilinkFormat: 'brackets',
	showPreviews: true,
	maxPreviewRows: 3,
	lastUsedTemplateId: undefined
};

/**
 * Default options for filename sanitization
 */
export const DEFAULT_FILENAME_OPTIONS: FilenameOptions = {
	maxLength: 255,
	removeSpecialChars: true,
	useCamelCase: false
};