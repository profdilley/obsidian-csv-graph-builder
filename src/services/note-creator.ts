import { TFile, Vault, normalizePath } from 'obsidian';
import { ImportTemplate, ColumnMapping, NotePreview, NoteCreationResult, FilenameOptions, DEFAULT_FILENAME_OPTIONS } from '../types';

/**
 * Service for creating Obsidian notes from CSV data
 */
export class NoteCreatorService {
	private vault: Vault;

	constructor(vault: Vault) {
		this.vault = vault;
	}

	/**
	 * Create a preview of notes that will be generated
	 */
	generatePreviews(
		data: Record<string, string>[],
		template: ImportTemplate,
		maxPreviews: number = 3
	): NotePreview[] {
		const previews: NotePreview[] = [];
		const previewData = data.slice(0, maxPreviews);

		for (const row of previewData) {
			try {
				const preview = this.createNotePreview(row, template);
				previews.push(preview);
			} catch (error) {
				// Skip invalid rows in preview
				console.warn('Failed to create preview for row:', error.message);
			}
		}

		return previews;
	}

	/**
	 * Create a single note preview
	 */
	createNotePreview(row: Record<string, string>, template: ImportTemplate): NotePreview {
		const titleValue = row[template.titleColumn];
		if (!titleValue || titleValue.trim() === '') {
			throw new Error(`Missing value for title column: ${template.titleColumn}`);
		}

		const filename = this.sanitizeFilename(titleValue);
		const frontmatter = this.generateFrontmatter(row, template);
		const body = this.generateNoteBody(row, template);
		const fullContent = this.assembleNoteContent(frontmatter, filename, body);

		return {
			filename,
			frontmatter,
			body,
			fullContent
		};
	}

	/**
	 * Create multiple notes from CSV data
	 */
	async createNotes(
		data: Record<string, string>[],
		template: ImportTemplate,
		destinationFolder: string,
		overwriteExisting: boolean = false,
		onProgress?: (current: number, total: number) => void
	): Promise<{
		successful: NoteCreationResult[];
		failed: NoteCreationResult[];
		skipped: NoteCreationResult[];
	}> {
		const successful: NoteCreationResult[] = [];
		const failed: NoteCreationResult[] = [];
		const skipped: NoteCreationResult[] = [];

		// Ensure destination folder exists
		await this.ensureFolderExists(destinationFolder);

		for (let i = 0; i < data.length; i++) {
			const row = data[i];

			try {
				const result = await this.createSingleNote(row, template, destinationFolder, overwriteExisting);

				if (result.success) {
					successful.push(result);
				} else if (result.error?.includes('already exists')) {
					skipped.push(result);
				} else {
					failed.push(result);
				}

			} catch (error) {
				failed.push({
					success: false,
					error: `Failed to create note: ${error.message}`
				});
			}

			// Report progress
			if (onProgress) {
				onProgress(i + 1, data.length);
			}

			// Yield control periodically to prevent UI freezing
			if (i % 10 === 0) {
				await new Promise(resolve => setTimeout(resolve, 0));
			}
		}

		return { successful, failed, skipped };
	}

	/**
	 * Create a single note from CSV row
	 */
	private async createSingleNote(
		row: Record<string, string>,
		template: ImportTemplate,
		destinationFolder: string,
		overwriteExisting: boolean
	): Promise<NoteCreationResult> {
		try {
			const preview = this.createNotePreview(row, template);
			let notePath = normalizePath(`${destinationFolder}/${preview.filename}.md`);

			// Handle existing files
			const existingFile = this.vault.getAbstractFileByPath(notePath);

			if (existingFile instanceof TFile) {
				if (!overwriteExisting) {
					// Generate unique filename
					notePath = await this.generateUniqueFilename(destinationFolder, preview.filename);
				}
			}

			// Create or update the note
			if (existingFile instanceof TFile && overwriteExisting) {
				await this.vault.modify(existingFile, preview.fullContent);
			} else {
				await this.vault.create(notePath, preview.fullContent);
			}

			return {
				success: true,
				notePath
			};

		} catch (error) {
			return {
				success: false,
				error: error.message
			};
		}
	}

	/**
	 * Generate YAML frontmatter from CSV row
	 */
	private generateFrontmatter(row: Record<string, string>, template: ImportTemplate): Record<string, any> {
		const frontmatter: Record<string, any> = {};

		for (const columnMapping of template.columns) {
			const value = row[columnMapping.csvColumn];

			if (value && value.trim() !== '') {
				const processedValue = this.processColumnValue(value, columnMapping);
				frontmatter[columnMapping.yamlKey] = processedValue;
			}
		}

		return frontmatter;
	}

	/**
	 * Generate note body content
	 */
	private generateNoteBody(row: Record<string, string>, template: ImportTemplate): string {
		const bodyParts: string[] = [];

		// Add title
		const titleValue = row[template.titleColumn];
		bodyParts.push(`# ${titleValue}`);
		bodyParts.push('');

		// Add columns that should be included in body
		const bodyColumns = template.columns.filter(col => col.includeInBody);

		if (bodyColumns.length > 0) {
			for (const columnMapping of bodyColumns) {
				const value = row[columnMapping.csvColumn];

				if (value && value.trim() !== '') {
					const processedValue = this.processColumnValue(value, columnMapping);
					const displayValue = Array.isArray(processedValue)
						? processedValue.join(', ')
						: String(processedValue);

					// Format based on relationship type
					if (columnMapping.relationshipType) {
						bodyParts.push(`**${this.formatRelationshipLabel(columnMapping.relationshipType)}:** ${displayValue}`);
					} else {
						bodyParts.push(`**${columnMapping.csvColumn}:** ${displayValue}`);
					}
				}
			}
		}

		return bodyParts.join('\n');
	}

	/**
	 * Process a column value based on mapping configuration
	 */
	private processColumnValue(value: string, mapping: ColumnMapping): string | string[] {
		if (!value || value.trim() === '') {
			return '';
		}

		// Handle semicolon-separated values
		const values = value.includes(';') ? value.split(';').map(v => v.trim()).filter(v => v !== '') : [value.trim()];

		if (mapping.createWikilink) {
			const wikilinks = values.map(v => `[[${v}]]`);
			return values.length === 1 ? wikilinks[0] : wikilinks;
		}

		return values.length === 1 ? values[0] : values;
	}

	/**
	 * Assemble complete note content
	 */
	private assembleNoteContent(frontmatter: Record<string, any>, title: string, body: string): string {
		const parts: string[] = [];

		// Add frontmatter if there's any
		if (Object.keys(frontmatter).length > 0) {
			parts.push('---');
			parts.push(this.stringifyYaml(frontmatter));
			parts.push('---');
			parts.push('');
		}

		// Add body content
		parts.push(body);

		return parts.join('\n');
	}

	/**
	 * Convert object to YAML string
	 */
	private stringifyYaml(obj: Record<string, any>): string {
		const lines: string[] = [];

		for (const [key, value] of Object.entries(obj)) {
			if (Array.isArray(value)) {
				// Handle arrays
				lines.push(`${key}:`);
				for (const item of value) {
					const yamlValue = this.formatYamlValue(item);
					lines.push(`  - ${yamlValue}`);
				}
			} else {
				// Handle single values
				const yamlValue = this.formatYamlValue(value);
				lines.push(`${key}: ${yamlValue}`);
			}
		}

		return lines.join('\n');
	}

	/**
	 * Format a value for YAML output
	 */
	private formatYamlValue(value: any): string {
		if (value === null || value === undefined) {
			return 'null';
		}

		const stringValue = String(value);

		// Quote if necessary
		if (this.needsYamlQuoting(stringValue)) {
			return `"${stringValue.replace(/"/g, '\\"')}"`;
		}

		return stringValue;
	}

	/**
	 * Check if a value needs quoting in YAML
	 */
	private needsYamlQuoting(value: string): boolean {
		// Quote if contains special characters or starts with special characters
		return /^[\[\]{}|>@`#%&*!?,'"\s]|[\n\r:]/.test(value) ||
			   /^(true|false|null|yes|no|on|off)$/i.test(value) ||
			   /^[0-9]/.test(value) ||
			   value !== value.trim();
	}

	/**
	 * Sanitize filename for file system compatibility
	 */
	private sanitizeFilename(filename: string, options: FilenameOptions = DEFAULT_FILENAME_OPTIONS): string {
		if (!filename || filename.trim() === '') {
			return 'Untitled';
		}

		let sanitized = filename.trim();

		// Remove or replace invalid characters
		if (options.removeSpecialChars) {
			// Replace invalid file system characters
			sanitized = sanitized.replace(/[<>:"/\\|?*]/g, '_');
			// Replace additional problematic characters
			sanitized = sanitized.replace(/[\x00-\x1f\x7f-\x9f]/g, '');
		}

		// Convert to camelCase if requested
		if (options.useCamelCase) {
			sanitized = sanitized.replace(/\s+(.)/g, (_, char) => char.toUpperCase());
			sanitized = sanitized.replace(/\s+/g, '');
		}

		// Remove extra whitespace
		sanitized = sanitized.replace(/\s+/g, ' ').trim();

		// Truncate if too long
		if (sanitized.length > options.maxLength) {
			sanitized = sanitized.substring(0, options.maxLength).trim();
		}

		// Ensure it's not empty after sanitization
		if (sanitized === '') {
			return 'Untitled';
		}

		return sanitized;
	}

	/**
	 * Format relationship label for display
	 */
	private formatRelationshipLabel(relationshipType: string): string {
		// Convert snake_case or camelCase to Title Case
		return relationshipType
			.replace(/[_-]/g, ' ')
			.replace(/([A-Z])/g, ' $1')
			.replace(/\b\w/g, char => char.toUpperCase())
			.trim();
	}

	/**
	 * Ensure a folder exists, creating it if necessary
	 */
	private async ensureFolderExists(folderPath: string): Promise<void> {
		if (!folderPath || folderPath.trim() === '') {
			return;
		}

		const normalizedPath = normalizePath(folderPath);
		const folder = this.vault.getAbstractFileByPath(normalizedPath);

		if (!folder) {
			await this.vault.createFolder(normalizedPath);
		}
	}

	/**
	 * Generate a unique filename when conflicts occur
	 */
	private async generateUniqueFilename(folder: string, baseFilename: string): Promise<string> {
		let counter = 1;
		let filename = baseFilename;

		while (true) {
			const testPath = normalizePath(`${folder}/${filename}.md`);
			const existingFile = this.vault.getAbstractFileByPath(testPath);

			if (!existingFile) {
				return testPath;
			}

			filename = `${baseFilename} (${counter})`;
			counter++;

			// Prevent infinite loops
			if (counter > 1000) {
				throw new Error('Unable to generate unique filename');
			}
		}
	}

	/**
	 * Validate that a template can be used with the provided data
	 */
	validateTemplateForData(template: ImportTemplate, data: Record<string, string>[]): string[] {
		const errors: string[] = [];

		if (data.length === 0) {
			errors.push('No data to validate against');
			return errors;
		}

		const sampleRow = data[0];
		const availableColumns = Object.keys(sampleRow);

		// Check if title column exists
		if (!availableColumns.includes(template.titleColumn)) {
			errors.push(`Title column "${template.titleColumn}" not found in CSV data`);
		}

		// Check if mapped columns exist
		for (const mapping of template.columns) {
			if (!availableColumns.includes(mapping.csvColumn)) {
				errors.push(`Column "${mapping.csvColumn}" not found in CSV data`);
			}
		}

		// Check for empty title values
		const emptyTitles = data.filter((row, index) => {
			const titleValue = row[template.titleColumn];
			return !titleValue || titleValue.trim() === '';
		});

		if (emptyTitles.length > 0) {
			errors.push(`${emptyTitles.length} row(s) have empty title column values`);
		}

		return errors;
	}
}