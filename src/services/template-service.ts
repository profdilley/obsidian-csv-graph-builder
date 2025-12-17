import { Plugin } from 'obsidian';
import { ImportTemplate, ColumnMapping, CsvGraphBuilderSettings, DEFAULT_SETTINGS } from '../types';

/**
 * Service for managing import templates with persistent storage
 */
export class TemplateService {
	private plugin: Plugin;
	private settings: CsvGraphBuilderSettings;

	constructor(plugin: Plugin) {
		this.plugin = plugin;
		this.settings = DEFAULT_SETTINGS;
	}

	/**
	 * Initialize the service by loading saved settings
	 */
	async initialize(): Promise<void> {
		const savedData = await this.plugin.loadData();
		if (savedData) {
			this.settings = {
				...DEFAULT_SETTINGS,
				...savedData
			};

			// Migrate templates if needed
			await this.migrateTemplatesIfNeeded();
		}
	}

	/**
	 * Get all saved templates
	 */
	getTemplates(): ImportTemplate[] {
		return [...this.settings.templates];
	}

	/**
	 * Get a template by ID
	 */
	getTemplate(id: string): ImportTemplate | undefined {
		return this.settings.templates.find(template => template.id === id);
	}

	/**
	 * Get the last used template
	 */
	getLastUsedTemplate(): ImportTemplate | undefined {
		if (this.settings.lastUsedTemplateId) {
			return this.getTemplate(this.settings.lastUsedTemplateId);
		}
		return undefined;
	}

	/**
	 * Create a new template
	 */
	async createTemplate(templateData: Omit<ImportTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<ImportTemplate> {
		const now = Date.now();
		const template: ImportTemplate = {
			...templateData,
			id: this.generateTemplateId(),
			createdAt: now,
			updatedAt: now
		};

		// Validate the template
		this.validateTemplate(template);

		this.settings.templates.push(template);
		await this.saveSettings();

		return template;
	}

	/**
	 * Update an existing template
	 */
	async updateTemplate(id: string, updates: Partial<Omit<ImportTemplate, 'id' | 'createdAt'>>): Promise<ImportTemplate | null> {
		const templateIndex = this.settings.templates.findIndex(t => t.id === id);

		if (templateIndex === -1) {
			return null;
		}

		const updatedTemplate: ImportTemplate = {
			...this.settings.templates[templateIndex],
			...updates,
			updatedAt: Date.now()
		};

		// Validate the updated template
		this.validateTemplate(updatedTemplate);

		this.settings.templates[templateIndex] = updatedTemplate;
		await this.saveSettings();

		return updatedTemplate;
	}

	/**
	 * Delete a template by ID
	 */
	async deleteTemplate(id: string): Promise<boolean> {
		const initialCount = this.settings.templates.length;
		this.settings.templates = this.settings.templates.filter(t => t.id !== id);

		if (this.settings.templates.length < initialCount) {
			// If deleted template was the last used one, clear the reference
			if (this.settings.lastUsedTemplateId === id) {
				this.settings.lastUsedTemplateId = undefined;
			}

			await this.saveSettings();
			return true;
		}

		return false;
	}

	/**
	 * Set the last used template
	 */
	async setLastUsedTemplate(templateId: string): Promise<void> {
		if (this.getTemplate(templateId)) {
			this.settings.lastUsedTemplateId = templateId;
			await this.saveSettings();
		}
	}

	/**
	 * Export templates as JSON
	 */
	exportTemplates(): string {
		return JSON.stringify({
			templates: this.settings.templates,
			exportedAt: new Date().toISOString(),
			version: '1.0.0'
		}, null, 2);
	}

	/**
	 * Import templates from JSON
	 */
	async importTemplates(jsonData: string, overwrite: boolean = false): Promise<{ success: boolean; imported: number; errors: string[] }> {
		const errors: string[] = [];
		let imported = 0;

		try {
			const data = JSON.parse(jsonData);

			if (!data.templates || !Array.isArray(data.templates)) {
				throw new Error('Invalid template data format');
			}

			for (const templateData of data.templates) {
				try {
					// Check if template already exists
					const existingTemplate = this.getTemplate(templateData.id);

					if (existingTemplate && !overwrite) {
						errors.push(`Template "${templateData.name}" already exists (skipped)`);
						continue;
					}

					// Create new ID if overwriting or ID conflicts
					if (existingTemplate || !templateData.id) {
						templateData.id = this.generateTemplateId();
					}

					// Ensure required fields
					templateData.createdAt = templateData.createdAt || Date.now();
					templateData.updatedAt = Date.now();

					// Validate template
					this.validateTemplate(templateData);

					if (existingTemplate) {
						await this.updateTemplate(existingTemplate.id, templateData);
					} else {
						this.settings.templates.push(templateData);
					}

					imported++;
				} catch (error) {
					errors.push(`Failed to import template "${templateData.name || 'Unknown'}": ${error.message}`);
				}
			}

			if (imported > 0) {
				await this.saveSettings();
			}

			return { success: true, imported, errors };
		} catch (error) {
			return {
				success: false,
				imported: 0,
				errors: [`Failed to parse template data: ${error.message}`]
			};
		}
	}

	/**
	 * Get current settings
	 */
	getSettings(): CsvGraphBuilderSettings {
		return { ...this.settings };
	}

	/**
	 * Update plugin settings
	 */
	async updateSettings(updates: Partial<CsvGraphBuilderSettings>): Promise<void> {
		this.settings = {
			...this.settings,
			...updates
		};
		await this.saveSettings();
	}

	/**
	 * Create a default template for common use cases
	 */
	async createDefaultTemplate(name: string, type: 'people' | 'companies' | 'generic'): Promise<ImportTemplate> {
		const baseTemplate = {
			name,
			destinationFolder: this.settings.defaultFolder || ''
		};

		switch (type) {
			case 'people':
				return await this.createTemplate({
					...baseTemplate,
					titleColumn: 'Name',
					columns: [
						{ csvColumn: 'Company', yamlKey: 'company', createWikilink: true, includeInBody: true, relationshipType: 'works_at' },
						{ csvColumn: 'Title', yamlKey: 'title', createWikilink: false, includeInBody: true },
						{ csvColumn: 'Manager', yamlKey: 'manager', createWikilink: true, includeInBody: true, relationshipType: 'reports_to' },
						{ csvColumn: 'Skills', yamlKey: 'skills', createWikilink: true, includeInBody: false }
					]
				});

			case 'companies':
				return await this.createTemplate({
					...baseTemplate,
					titleColumn: 'Company',
					columns: [
						{ csvColumn: 'Industry', yamlKey: 'industry', createWikilink: true, includeInBody: true },
						{ csvColumn: 'Size', yamlKey: 'size', createWikilink: false, includeInBody: true },
						{ csvColumn: 'Location', yamlKey: 'location', createWikilink: true, includeInBody: true },
						{ csvColumn: 'Founded', yamlKey: 'founded', createWikilink: false, includeInBody: true }
					]
				});

			case 'generic':
			default:
				return await this.createTemplate({
					...baseTemplate,
					titleColumn: 'Name',
					columns: [
						{ csvColumn: 'Category', yamlKey: 'category', createWikilink: true, includeInBody: true },
						{ csvColumn: 'Tags', yamlKey: 'tags', createWikilink: true, includeInBody: false },
						{ csvColumn: 'Description', yamlKey: 'description', createWikilink: false, includeInBody: true }
					]
				});
		}
	}

	/**
	 * Private method to save settings to persistent storage
	 */
	private async saveSettings(): Promise<void> {
		await this.plugin.saveData(this.settings);
	}

	/**
	 * Generate a unique template ID
	 */
	private generateTemplateId(): string {
		return `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
	}

	/**
	 * Validate template structure
	 */
	private validateTemplate(template: ImportTemplate): void {
		if (!template.name || template.name.trim() === '') {
			throw new Error('Template name is required');
		}

		if (!template.titleColumn || template.titleColumn.trim() === '') {
			throw new Error('Title column is required');
		}

		if (!template.columns || template.columns.length === 0) {
			throw new Error('At least one column mapping is required');
		}

		// Validate each column mapping
		for (const column of template.columns) {
			if (!column.csvColumn || column.csvColumn.trim() === '') {
				throw new Error('CSV column name is required for all mappings');
			}

			if (!column.yamlKey || column.yamlKey.trim() === '') {
				throw new Error('YAML key is required for all mappings');
			}

			// Ensure YAML key is valid
			if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column.yamlKey)) {
				throw new Error(`Invalid YAML key: ${column.yamlKey}. Must start with a letter or underscore and contain only letters, numbers, and underscores.`);
			}
		}

		// Check for duplicate CSV columns
		const csvColumns = template.columns.map(c => c.csvColumn);
		const uniqueColumns = new Set(csvColumns);
		if (uniqueColumns.size !== csvColumns.length) {
			throw new Error('Duplicate CSV column mappings are not allowed');
		}

		// Check for duplicate YAML keys
		const yamlKeys = template.columns.map(c => c.yamlKey);
		const uniqueKeys = new Set(yamlKeys);
		if (uniqueKeys.size !== yamlKeys.length) {
			throw new Error('Duplicate YAML keys are not allowed');
		}
	}

	/**
	 * Migrate templates if data format changes
	 */
	private async migrateTemplatesIfNeeded(): Promise<void> {
		// Future migration logic can be added here
		// For now, ensure all templates have required fields
		let needsSave = false;

		for (const template of this.settings.templates) {
			if (!template.id) {
				template.id = this.generateTemplateId();
				needsSave = true;
			}
			if (!template.createdAt) {
				template.createdAt = Date.now();
				needsSave = true;
			}
			if (!template.updatedAt) {
				template.updatedAt = template.createdAt;
				needsSave = true;
			}
		}

		if (needsSave) {
			await this.saveSettings();
		}
	}
}