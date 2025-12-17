import { App, Notice, Plugin } from 'obsidian';
import { TemplateService } from './services/template-service';
import { ImportModal } from './ui/import-modal';
import { CsvGraphBuilderSettingTab } from './settings/settings-tab';
import { CsvGraphBuilderSettings, DEFAULT_SETTINGS } from './types';

/**
 * CSV Graph Builder Plugin for Obsidian
 *
 * Imports CSV files and creates interconnected notes with:
 * - Persistent import templates
 * - Automatic wikilink conversion
 * - Visual column mapping interface
 * - YAML frontmatter generation
 */
export default class CsvGraphBuilderPlugin extends Plugin {
	private templateService: TemplateService;
	private settings: CsvGraphBuilderSettings;

	async onload() {
		console.log('Loading CSV Graph Builder plugin');

		// Initialize services
		this.templateService = new TemplateService(this);
		await this.templateService.initialize();

		// Set up UI elements
		this.setupRibbonIcon();
		this.setupCommands();
		this.setupSettingsTab();

		// Add status bar item
		const statusBarItem = this.addStatusBarItem();
		statusBarItem.setText('CSV Graph Builder');
		statusBarItem.title = 'CSV Graph Builder - Import CSV files as interconnected notes';

		console.log('CSV Graph Builder plugin loaded successfully');
	}

	onunload() {
		console.log('Unloading CSV Graph Builder plugin');
	}

	/**
	 * Set up the ribbon icon for quick access to CSV import
	 */
	private setupRibbonIcon() {
		const ribbonIconEl = this.addRibbonIcon('table', 'Import CSV', (evt: MouseEvent) => {
			this.openImportModal();
		});

		ribbonIconEl.addClass('csv-graph-builder-ribbon-icon');
		ribbonIconEl.title = 'CSV Graph Builder: Import CSV files';
	}

	/**
	 * Register plugin commands
	 */
	private setupCommands() {
		// Main import command
		this.addCommand({
			id: 'import-csv',
			name: 'Import CSV File',
			callback: () => {
				this.openImportModal();
			}
		});

		// Quick template commands for common use cases
		this.addCommand({
			id: 'create-people-template',
			name: 'Create People Template',
			callback: async () => {
				try {
					await this.templateService.createDefaultTemplate('People Template', 'people');
					new Notice('People template created successfully');
				} catch (error) {
					new Notice(`Failed to create people template: ${error.message}`);
				}
			}
		});

		this.addCommand({
			id: 'create-companies-template',
			name: 'Create Companies Template',
			callback: async () => {
				try {
					await this.templateService.createDefaultTemplate('Companies Template', 'companies');
					new Notice('Companies template created successfully');
				} catch (error) {
					new Notice(`Failed to create companies template: ${error.message}`);
				}
			}
		});

		this.addCommand({
			id: 'create-generic-template',
			name: 'Create Generic Template',
			callback: async () => {
				try {
					await this.templateService.createDefaultTemplate('Generic Template', 'generic');
					new Notice('Generic template created successfully');
				} catch (error) {
					new Notice(`Failed to create generic template: ${error.message}`);
				}
			}
		});

		// Export templates command
		this.addCommand({
			id: 'export-templates',
			name: 'Export Templates',
			callback: () => {
				try {
					const templatesJson = this.templateService.exportTemplates();
					this.downloadJson(templatesJson, 'csv-graph-builder-templates.json');
					new Notice('Templates exported successfully');
				} catch (error) {
					new Notice(`Failed to export templates: ${error.message}`);
				}
			}
		});
	}

	/**
	 * Set up the settings tab
	 */
	private setupSettingsTab() {
		this.addSettingTab(new CsvGraphBuilderSettingTab(this.app, this, this.templateService));
	}

	/**
	 * Open the import modal
	 */
	private openImportModal() {
		const modal = new ImportModal(this.app, this.templateService);
		modal.open();
	}

	/**
	 * Get the template service instance
	 */
	getTemplateService(): TemplateService {
		return this.templateService;
	}

	/**
	 * Get plugin settings
	 */
	getSettings(): CsvGraphBuilderSettings {
		return this.settings;
	}

	/**
	 * Download JSON data as file
	 */
	private downloadJson(jsonString: string, filename: string) {
		const blob = new Blob([jsonString], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}
}
