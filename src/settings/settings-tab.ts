import { App, PluginSettingTab, Setting, Notice, Modal, TextComponent, DropdownComponent } from 'obsidian';
import { TemplateService } from '../services/template-service';
import { ImportTemplate, ColumnMapping } from '../types';

/**
 * Settings tab for CSV Graph Builder plugin
 */
export class CsvGraphBuilderSettingTab extends PluginSettingTab {
	private templateService: TemplateService;

	constructor(app: App, plugin: any, templateService: TemplateService) {
		super(app, plugin);
		this.templateService = templateService;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		// Header
		containerEl.createEl('h2', { text: 'CSV Graph Builder Settings' });

		this.displayGeneralSettings();
		this.displayTemplateManagement();
		this.displayImportExport();
	}

	private displayGeneralSettings() {
		const { containerEl } = this;

		containerEl.createEl('h3', { text: 'General Settings' });

		const settings = this.templateService.getSettings();

		// Default folder setting
		new Setting(containerEl)
			.setName('Default destination folder')
			.setDesc('Default folder for imported notes (leave empty for root)')
			.addText(text => {
				text.setPlaceholder('folder/subfolder')
					.setValue(settings.defaultFolder)
					.onChange(async (value) => {
						await this.templateService.updateSettings({ defaultFolder: value });
					});
			});

		// Wikilink format preference
		new Setting(containerEl)
			.setName('Wikilink format')
			.setDesc('How wikilinks should be formatted')
			.addDropdown(dropdown => {
				dropdown.addOption('brackets', '[[Link]]')
					.addOption('brackets_alias', '[[Link|Alias]]')
					.setValue(settings.wikilinkFormat)
					.onChange(async (value: 'brackets' | 'brackets_alias') => {
						await this.templateService.updateSettings({ wikilinkFormat: value });
					});
			});

		// Show previews setting
		new Setting(containerEl)
			.setName('Show import previews')
			.setDesc('Display note previews in the import dialog')
			.addToggle(toggle => {
				toggle.setValue(settings.showPreviews)
					.onChange(async (value) => {
						await this.templateService.updateSettings({ showPreviews: value });
					});
			});

		// Max preview rows
		new Setting(containerEl)
			.setName('Maximum preview rows')
			.setDesc('Number of preview rows to show in import dialog')
			.addSlider(slider => {
				slider.setLimits(1, 10, 1)
					.setValue(settings.maxPreviewRows)
					.setDynamicTooltip()
					.onChange(async (value) => {
						await this.templateService.updateSettings({ maxPreviewRows: value });
					});
			});
	}

	private displayTemplateManagement() {
		const { containerEl } = this;

		containerEl.createEl('h3', { text: 'Template Management' });

		// Create new template buttons
		const createTemplateContainer = containerEl.createEl('div', { cls: 'template-create-buttons' });
		new Setting(createTemplateContainer)
			.setName('Create default templates')
			.setDesc('Quick setup for common use cases')
			.addButton(btn => {
				btn.setButtonText('People Template')
					.onClick(async () => {
						try {
							await this.templateService.createDefaultTemplate('People CSV Template', 'people');
							new Notice('People template created');
							this.display(); // Refresh
						} catch (error) {
							new Notice(`Failed to create template: ${error.message}`);
						}
					});
			})
			.addButton(btn => {
				btn.setButtonText('Companies Template')
					.onClick(async () => {
						try {
							await this.templateService.createDefaultTemplate('Companies CSV Template', 'companies');
							new Notice('Companies template created');
							this.display(); // Refresh
						} catch (error) {
							new Notice(`Failed to create template: ${error.message}`);
						}
					});
			})
			.addButton(btn => {
				btn.setButtonText('Generic Template')
					.onClick(async () => {
						try {
							await this.templateService.createDefaultTemplate('Generic CSV Template', 'generic');
							new Notice('Generic template created');
							this.display(); // Refresh
						} catch (error) {
							new Notice(`Failed to create template: ${error.message}`);
						}
					});
			});

		// Templates list
		const templates = this.templateService.getTemplates();

		if (templates.length === 0) {
			containerEl.createEl('p', {
				text: 'No templates saved yet. Create your first template during CSV import or use the quick setup buttons above.',
				cls: 'setting-item-description'
			});
		} else {
			containerEl.createEl('h4', { text: 'Saved Templates' });

			for (const template of templates) {
				this.displayTemplateItem(containerEl, template);
			}
		}
	}

	private displayTemplateItem(container: HTMLElement, template: ImportTemplate) {
		const templateContainer = container.createEl('div', { cls: 'template-item' });

		// Template header
		const headerContainer = templateContainer.createEl('div', { cls: 'template-header' });
		headerContainer.createEl('h4', { text: template.name });

		const actionsContainer = headerContainer.createEl('div', { cls: 'template-actions' });

		new Setting(actionsContainer)
			.addButton(btn => {
				btn.setButtonText('Edit')
					.setTooltip('Edit template')
					.onClick(() => {
						new TemplateEditModal(this.app, this.templateService, template, () => {
							this.display(); // Refresh after edit
						}).open();
					});
			})
			.addButton(btn => {
				btn.setButtonText('Delete')
					.setTooltip('Delete template')
					.setWarning()
					.onClick(async () => {
						const confirmed = await this.confirmDeletion(template.name);
						if (confirmed) {
							const success = await this.templateService.deleteTemplate(template.id);
							if (success) {
								new Notice(`Template "${template.name}" deleted`);
								this.display(); // Refresh
							} else {
								new Notice('Failed to delete template');
							}
						}
					});
			});

		// Template details
		const detailsContainer = templateContainer.createEl('div', { cls: 'template-details' });

		detailsContainer.createEl('p', {
			text: `Title column: ${template.titleColumn}`,
			cls: 'template-detail'
		});

		detailsContainer.createEl('p', {
			text: `Columns: ${template.columns.length} mapped`,
			cls: 'template-detail'
		});

		if (template.destinationFolder) {
			detailsContainer.createEl('p', {
				text: `Default folder: ${template.destinationFolder}`,
				cls: 'template-detail'
			});
		}

		detailsContainer.createEl('p', {
			text: `Created: ${new Date(template.createdAt).toLocaleDateString()}`,
			cls: 'template-detail'
		});

		// Column mappings (collapsible)
		const mappingsToggle = templateContainer.createEl('details', { cls: 'template-mappings' });
		mappingsToggle.createEl('summary', { text: 'View column mappings' });

		const mappingsList = mappingsToggle.createEl('ul');
		for (const mapping of template.columns) {
			const listItem = mappingsList.createEl('li');
			let mappingText = `${mapping.csvColumn} → ${mapping.yamlKey}`;

			if (mapping.createWikilink) {
				mappingText += ' (wikilink)';
			}

			if (mapping.relationshipType) {
				mappingText += ` [${mapping.relationshipType}]`;
			}

			listItem.textContent = mappingText;
		}
	}

	private displayImportExport() {
		const { containerEl } = this;

		containerEl.createEl('h3', { text: 'Import/Export Templates' });

		// Export templates
		new Setting(containerEl)
			.setName('Export templates')
			.setDesc('Download all templates as JSON file')
			.addButton(btn => {
				btn.setButtonText('Export')
					.onClick(() => {
						const templatesJson = this.templateService.exportTemplates();
						this.downloadJson(templatesJson, 'csv-graph-builder-templates.json');
					});
			});

		// Import templates
		new Setting(containerEl)
			.setName('Import templates')
			.setDesc('Load templates from JSON file')
			.addButton(btn => {
				btn.setButtonText('Import')
					.onClick(() => {
						this.importTemplatesFromFile();
					});
			});
	}

	private async confirmDeletion(templateName: string): Promise<boolean> {
		return new Promise((resolve) => {
			const modal = new Modal(this.app);
			modal.titleEl.setText('Confirm Deletion');

			const content = modal.contentEl;
			content.createEl('p', { text: `Are you sure you want to delete the template "${templateName}"?` });
			content.createEl('p', {
				text: 'This action cannot be undone.',
				cls: 'mod-warning'
			});

			const buttonContainer = content.createEl('div', { cls: 'modal-button-container' });

			const cancelBtn = buttonContainer.createEl('button', { text: 'Cancel' });
			cancelBtn.onclick = () => {
				modal.close();
				resolve(false);
			};

			const deleteBtn = buttonContainer.createEl('button', { text: 'Delete', cls: 'mod-warning' });
			deleteBtn.onclick = () => {
				modal.close();
				resolve(true);
			};

			modal.open();
		});
	}

	private downloadJson(jsonString: string, filename: string) {
		const blob = new Blob([jsonString], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	private importTemplatesFromFile() {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = '.json';

		input.onchange = async (e) => {
			const file = (e.target as HTMLInputElement).files?.[0];
			if (file) {
				try {
					const content = await this.readFile(file);
					const result = await this.templateService.importTemplates(content, false);

					if (result.success) {
						new Notice(`Successfully imported ${result.imported} template(s)`);
						if (result.errors.length > 0) {
							new Notice(`Warnings: ${result.errors.length} issues encountered`);
						}
						this.display(); // Refresh
					} else {
						new Notice(`Import failed: ${result.errors.join(', ')}`);
					}
				} catch (error) {
					new Notice(`Failed to read file: ${error.message}`);
				}
			}
		};

		input.click();
	}

	private readFile(file: File): Promise<string> {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = (e) => resolve(e.target?.result as string);
			reader.onerror = (e) => reject(e);
			reader.readAsText(file);
		});
	}
}

/**
 * Modal for editing templates
 */
class TemplateEditModal extends Modal {
	private templateService: TemplateService;
	private template: ImportTemplate;
	private onSave: () => void;

	constructor(app: App, templateService: TemplateService, template: ImportTemplate, onSave: () => void) {
		super(app);
		this.templateService = templateService;
		this.template = { ...template }; // Create a copy
		this.onSave = onSave;
	}

	onOpen() {
		this.titleEl.setText('Edit Template');
		this.displayForm();
	}

	private displayForm() {
		const { contentEl } = this;
		contentEl.empty();

		// Template name
		new Setting(contentEl)
			.setName('Template name')
			.addText(text => {
				text.setValue(this.template.name)
					.onChange(value => {
						this.template.name = value;
					});
			});

		// Title column
		new Setting(contentEl)
			.setName('Title column')
			.setDesc('CSV column to use as note title/filename')
			.addText(text => {
				text.setValue(this.template.titleColumn)
					.onChange(value => {
						this.template.titleColumn = value;
					});
			});

		// Default folder
		new Setting(contentEl)
			.setName('Default destination folder')
			.addText(text => {
				text.setValue(this.template.destinationFolder)
					.setPlaceholder('folder/subfolder')
					.onChange(value => {
						this.template.destinationFolder = value;
					});
			});

		// Column mappings
		contentEl.createEl('h3', { text: 'Column Mappings' });

		const mappingsContainer = contentEl.createEl('div', { cls: 'column-mappings' });

		for (let i = 0; i < this.template.columns.length; i++) {
			const mapping = this.template.columns[i];
			this.displayColumnMappingEditor(mappingsContainer, mapping, i);
		}

		// Add new mapping button
		new Setting(contentEl)
			.addButton(btn => {
				btn.setButtonText('Add Column Mapping')
					.onClick(() => {
						this.template.columns.push({
							csvColumn: '',
							yamlKey: '',
							createWikilink: false,
							includeInBody: true
						});
						this.displayForm(); // Refresh
					});
			});

		// Buttons
		const buttonContainer = contentEl.createEl('div', { cls: 'modal-button-container' });

		const cancelBtn = buttonContainer.createEl('button', { text: 'Cancel' });
		cancelBtn.onclick = () => this.close();

		const saveBtn = buttonContainer.createEl('button', { text: 'Save', cls: 'mod-cta' });
		saveBtn.onclick = async () => {
			try {
				await this.templateService.updateTemplate(this.template.id, {
					name: this.template.name,
					titleColumn: this.template.titleColumn,
					columns: this.template.columns,
					destinationFolder: this.template.destinationFolder
				});

				new Notice('Template updated successfully');
				this.onSave();
				this.close();
			} catch (error) {
				new Notice(`Failed to update template: ${error.message}`);
			}
		};
	}

	private displayColumnMappingEditor(container: HTMLElement, mapping: ColumnMapping, index: number) {
		const mappingContainer = container.createEl('div', { cls: 'column-mapping-editor' });

		// Header with delete button
		const header = mappingContainer.createEl('div', { cls: 'mapping-header' });
		header.createEl('h4', { text: `Column ${index + 1}` });

		const deleteBtn = header.createEl('button', { text: '×', cls: 'mapping-delete' });
		deleteBtn.onclick = () => {
			this.template.columns.splice(index, 1);
			this.displayForm(); // Refresh
		};

		// CSV column
		new Setting(mappingContainer)
			.setName('CSV column')
			.addText(text => {
				text.setValue(mapping.csvColumn)
					.onChange(value => {
						mapping.csvColumn = value;
					});
			});

		// YAML key
		new Setting(mappingContainer)
			.setName('YAML key')
			.addText(text => {
				text.setValue(mapping.yamlKey)
					.onChange(value => {
						mapping.yamlKey = value;
					});
			});

		// Create wikilink
		new Setting(mappingContainer)
			.setName('Create wikilink')
			.addToggle(toggle => {
				toggle.setValue(mapping.createWikilink)
					.onChange(value => {
						mapping.createWikilink = value;
					});
			});

		// Include in body
		new Setting(mappingContainer)
			.setName('Include in body')
			.addToggle(toggle => {
				toggle.setValue(mapping.includeInBody)
					.onChange(value => {
						mapping.includeInBody = value;
					});
			});

		// Relationship type
		new Setting(mappingContainer)
			.setName('Relationship type')
			.setDesc('Optional semantic relationship')
			.addText(text => {
				text.setValue(mapping.relationshipType || '')
					.setPlaceholder('works_at')
					.onChange(value => {
						mapping.relationshipType = value || undefined;
					});
			});
	}
}