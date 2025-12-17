import { Modal, App, Setting, Notice, DropdownComponent, ButtonComponent, TextComponent, ToggleComponent } from 'obsidian';
import { ImportStep, ImportWizardState, ImportTemplate, ColumnMapping, ImportOptions } from '../types';
import { TemplateService } from '../services/template-service';
import { CsvParserService } from '../services/csv-parser';
import { NoteCreatorService } from '../services/note-creator';

/**
 * Multi-step modal for importing CSV files
 */
export class ImportModal extends Modal {
	private templateService: TemplateService;
	private noteCreator: NoteCreatorService;
	private state: ImportWizardState;
	public contentEl: HTMLElement;

	// UI Components
	private stepIndicator: HTMLElement;
	private navigationButtons: HTMLElement;
	private prevButton: ButtonComponent;
	private nextButton: ButtonComponent;
	private importButton: ButtonComponent;
	private cancelButton: ButtonComponent;

	constructor(app: App, templateService: TemplateService) {
		super(app);
		this.templateService = templateService;
		this.noteCreator = new NoteCreatorService(this.app.vault);

		this.state = {
			currentStep: ImportStep.FILE_SELECTION,
			isNewTemplate: false
		};
	}

	onOpen() {
		this.contentEl = this.modalEl.querySelector('.modal-content')!;
		this.contentEl.empty();

		this.createHeader();
		this.createStepIndicator();
		this.createMainContent();
		this.createNavigation();

		this.renderCurrentStep();
	}

	onClose() {
		this.contentEl.empty();
	}

	private createHeader() {
		const header = this.contentEl.createEl('div', { cls: 'csv-import-header' });
		header.createEl('h2', { text: 'CSV Graph Builder' });
		header.createEl('p', {
			text: 'Import CSV files and create interconnected notes with wikilinks',
			cls: 'csv-import-subtitle'
		});
	}

	private createStepIndicator() {
		this.stepIndicator = this.contentEl.createEl('div', { cls: 'csv-import-steps' });
		this.updateStepIndicator();
	}

	private createMainContent() {
		this.contentEl.createEl('div', { cls: 'csv-import-content', attr: { id: 'csv-import-main' } });
	}

	private createNavigation() {
		this.navigationButtons = this.contentEl.createEl('div', { cls: 'csv-import-navigation' });

		const leftButtons = this.navigationButtons.createEl('div', { cls: 'nav-left' });
		const rightButtons = this.navigationButtons.createEl('div', { cls: 'nav-right' });

		// Cancel button
		new Setting(leftButtons)
			.addButton(btn => {
				this.cancelButton = btn;
				btn.setButtonText('Cancel')
					.onClick(() => this.close());
			});

		// Navigation buttons
		const navContainer = rightButtons.createEl('div', { cls: 'nav-buttons' });

		new Setting(navContainer)
			.addButton(btn => {
				this.prevButton = btn;
				btn.setButtonText('Previous')
					.onClick(() => this.goToPreviousStep());
			})
			.addButton(btn => {
				this.nextButton = btn;
				btn.setButtonText('Next')
					.onClick(() => this.goToNextStep());
			})
			.addButton(btn => {
				this.importButton = btn;
				btn.setButtonText('Import')
					.setCta()
					.onClick(() => this.performImport());
			});

		this.updateNavigationButtons();
	}

	private updateStepIndicator() {
		this.stepIndicator.empty();

		const steps = [
			{ step: ImportStep.FILE_SELECTION, label: 'File & Template' },
			{ step: ImportStep.COLUMN_MAPPING, label: 'Column Mapping' },
			{ step: ImportStep.IMPORT_OPTIONS, label: 'Import Options' },
			{ step: ImportStep.PREVIEW_IMPORT, label: 'Preview & Import' }
		];

		for (const stepInfo of steps) {
			const stepEl = this.stepIndicator.createEl('div', {
				cls: `step ${stepInfo.step === this.state.currentStep ? 'active' : ''} ${stepInfo.step < this.state.currentStep ? 'completed' : ''}`
			});
			stepEl.createEl('span', { cls: 'step-number', text: stepInfo.step.toString() });
			stepEl.createEl('span', { cls: 'step-label', text: stepInfo.label });
		}
	}

	private updateNavigationButtons() {
		const isFirstStep = this.state.currentStep === ImportStep.FILE_SELECTION;
		const isLastStep = this.state.currentStep === ImportStep.PREVIEW_IMPORT;

		this.prevButton.setDisabled(isFirstStep);
		this.nextButton.setDisabled(isLastStep || !this.canProceedToNextStep());

		if (isLastStep) {
			this.importButton.buttonEl.style.display = '';
			this.nextButton.buttonEl.style.display = 'none';
		} else {
			this.importButton.buttonEl.style.display = 'none';
			this.nextButton.buttonEl.style.display = '';
		}
	}

	private renderCurrentStep() {
		const mainContent = this.contentEl.querySelector('#csv-import-main')! as HTMLElement;
		mainContent.empty();

		switch (this.state.currentStep) {
			case ImportStep.FILE_SELECTION:
				this.renderFileSelectionStep(mainContent);
				break;
			case ImportStep.COLUMN_MAPPING:
				this.renderColumnMappingStep(mainContent);
				break;
			case ImportStep.IMPORT_OPTIONS:
				this.renderImportOptionsStep(mainContent);
				break;
			case ImportStep.PREVIEW_IMPORT:
				this.renderPreviewStep(mainContent);
				break;
		}

		this.updateStepIndicator();
		this.updateNavigationButtons();
	}

	private renderFileSelectionStep(container: HTMLElement) {
		container.createEl('h3', { text: 'Step 1: Select File and Template' });

		// File input
		new Setting(container)
			.setName('CSV File')
			.setDesc('Select a CSV file to import')
			.addButton(btn => {
				btn.setButtonText('Choose File')
					.onClick(() => this.selectFile());
			});

		if (this.state.csvFilename) {
			const fileInfo = container.createEl('div', { cls: 'file-info' });
			fileInfo.createEl('p', { text: `Selected: ${this.state.csvFilename}` });

			if (this.state.parsedData) {
				fileInfo.createEl('p', { text: `${this.state.parsedData.data.length} rows, ${this.state.parsedData.headers.length} columns` });
			}
		}

		// Template selection
		if (this.state.csvContent) {
			this.renderTemplateSelection(container);
		}
	}

	private renderTemplateSelection(container: HTMLElement) {
		const templates = this.templateService.getTemplates();
		const lastUsedTemplate = this.templateService.getLastUsedTemplate();

		new Setting(container)
			.setName('Import Template')
			.setDesc('Choose how to map CSV columns to note properties')
			.addDropdown(dropdown => {
				dropdown.addOption('', 'Select template...');
				dropdown.addOption('new', 'Create New Template');

				for (const template of templates) {
					dropdown.addOption(template.id, template.name);
				}

				// Select last used template by default
				if (lastUsedTemplate) {
					dropdown.setValue(lastUsedTemplate.id);
					this.state.template = lastUsedTemplate;
				}

				dropdown.onChange(value => {
					if (value === 'new') {
						this.state.isNewTemplate = true;
						this.state.template = undefined;
					} else if (value) {
						this.state.isNewTemplate = false;
						this.state.template = this.templateService.getTemplate(value);
					} else {
						this.state.isNewTemplate = false;
						this.state.template = undefined;
					}
					this.updateNavigationButtons();
				});
			});

		// Show CSV preview
		if (this.state.parsedData && this.state.parsedData.preview.length > 0) {
			container.createEl('h4', { text: 'CSV Preview' });
			this.renderCsvPreview(container, this.state.parsedData.preview);
		}
	}

	private renderCsvPreview(container: HTMLElement, previewData: Record<string, string>[]) {
		const table = container.createEl('table', { cls: 'csv-preview-table' });
		const thead = table.createEl('thead');
		const tbody = table.createEl('tbody');

		// Headers
		if (previewData.length > 0) {
			const headerRow = thead.createEl('tr');
			for (const header of Object.keys(previewData[0])) {
				headerRow.createEl('th', { text: header });
			}

			// Data rows
			for (const row of previewData) {
				const dataRow = tbody.createEl('tr');
				for (const value of Object.values(row)) {
					const cell = dataRow.createEl('td', { text: value || '' });
					if (value && value.length > 50) {
						cell.title = value;
						cell.textContent = value.substring(0, 47) + '...';
					}
				}
			}
		}
	}

	private renderColumnMappingStep(container: HTMLElement) {
		if (!this.state.isNewTemplate) {
			// Skip this step if using existing template
			this.goToNextStep();
			return;
		}

		container.createEl('h3', { text: 'Step 2: Configure Column Mapping' });

		if (!this.state.parsedData) {
			container.createEl('p', { text: 'No CSV data available. Please go back and select a file.' });
			return;
		}

		// Initialize variables
		let templateName = '';
		let titleColumn = this.state.parsedData.headers[0] || '';

		// Create initial column mappings
		const columnMappings: ColumnMapping[] = [];
		for (const header of this.state.parsedData.headers) {
			if (header === titleColumn) continue; // Skip title column

			const mapping: ColumnMapping = {
				csvColumn: header,
				yamlKey: CsvParserService.normalizeColumnName(header),
				createWikilink: false,
				includeInBody: true
			};

			columnMappings.push(mapping);
		}

		// Initialize template in state so onChange callbacks can update it
		this.state.template = {
			id: '',
			name: templateName,
			titleColumn: titleColumn,
			columns: columnMappings,
			destinationFolder: '',
			createdAt: Date.now(),
			updatedAt: Date.now()
		};

		// Template name
		new Setting(container)
			.setName('Template Name')
			.setDesc('Give this template a name for future use')
			.addText(text => {
				text.setPlaceholder('My CSV Template')
					.onChange(value => {
						templateName = value;
						// Update template in state immediately and refresh navigation buttons
						this.state.template!.name = templateName;
						this.updateNavigationButtons();
					});
			});

		// Title column selection
		new Setting(container)
			.setName('Title Column')
			.setDesc('Which column should be used as the note title/filename?')
			.addDropdown(dropdown => {
				for (const header of this.state.parsedData!.headers) {
					dropdown.addOption(header, header);
				}
				dropdown.setValue(titleColumn);
				dropdown.onChange(value => {
					titleColumn = value;
					// Update template in state immediately and refresh navigation buttons
					this.state.template!.titleColumn = titleColumn;
					this.updateNavigationButtons();
				});
			});

		// Column mappings
		container.createEl('h4', { text: 'Column Mappings' });
		const mappingsContainer = container.createEl('div', { cls: 'column-mappings' });

		for (const mapping of columnMappings) {
			this.renderColumnMappingRow(mappingsContainer, mapping);
		}
	}

	private renderColumnMappingRow(container: Element, mapping: ColumnMapping) {
		const row = container.createEl('div', { cls: 'column-mapping-row' });

		row.createEl('div', { cls: 'column-name', text: mapping.csvColumn });

		const controls = row.createEl('div', { cls: 'column-controls' });

		// YAML key
		new Setting(controls)
			.setName('YAML Key')
			.addText(text => {
				text.setValue(mapping.yamlKey)
					.onChange(value => {
						mapping.yamlKey = value;
					});
			});

		// Wikilink toggle
		new Setting(controls)
			.setName('Create Wikilink')
			.addToggle(toggle => {
				toggle.setValue(mapping.createWikilink)
					.onChange(value => {
						mapping.createWikilink = value;
					});
			});

		// Include in body toggle
		new Setting(controls)
			.setName('Include in Body')
			.addToggle(toggle => {
				toggle.setValue(mapping.includeInBody)
					.onChange(value => {
						mapping.includeInBody = value;
					});
			});

		// Relationship type (optional)
		new Setting(controls)
			.setName('Relationship Type')
			.setDesc('Optional: semantic relationship (e.g., "works_at", "knows")')
			.addText(text => {
				text.setPlaceholder('works_at')
					.onChange(value => {
						mapping.relationshipType = value || undefined;
					});
			});
	}

	private renderImportOptionsStep(container: HTMLElement) {
		container.createEl('h3', { text: 'Step 3: Import Options' });

		let destinationFolder = this.state.template?.destinationFolder || this.templateService.getSettings().defaultFolder || '';
		let overwriteExisting = false;

		// Destination folder
		new Setting(container)
			.setName('Destination Folder')
			.setDesc('Where should the notes be created? (leave empty for root)')
			.addText(text => {
				text.setValue(destinationFolder)
					.setPlaceholder('folder/subfolder')
					.onChange(value => {
						destinationFolder = value;
					});
			});

		// Overwrite option
		new Setting(container)
			.setName('Overwrite Existing Notes')
			.setDesc('Replace existing notes with the same name')
			.addToggle(toggle => {
				toggle.setValue(overwriteExisting)
					.onChange(value => {
						overwriteExisting = value;
					});
			});

		// Save options
		this.state.options = {
			template: this.state.template!,
			destinationFolder,
			overwriteExisting,
			handleDuplicates: true
		};
	}

	private renderPreviewStep(container: HTMLElement) {
		container.createEl('h3', { text: 'Step 4: Preview & Import' });

		if (!this.state.parsedData || !this.state.template || !this.state.options) {
			container.createEl('p', { text: 'Missing required data. Please review previous steps.' });
			return;
		}

		// Summary
		const summary = container.createEl('div', { cls: 'import-summary' });
		summary.createEl('p', { text: `Template: ${this.state.template.name}` });
		summary.createEl('p', { text: `Rows to import: ${this.state.parsedData.data.length}` });
		summary.createEl('p', { text: `Destination: ${this.state.options.destinationFolder || 'Root folder'}` });

		// Validate template
		const validationErrors = this.noteCreator.validateTemplateForData(
			this.state.template,
			this.state.parsedData.data
		);

		if (validationErrors.length > 0) {
			const errorContainer = container.createEl('div', { cls: 'validation-errors' });
			errorContainer.createEl('h4', { text: 'Validation Errors' });
			for (const error of validationErrors) {
				errorContainer.createEl('p', { cls: 'error-message', text: error });
			}
			return;
		}

		// Generate preview
		const previews = this.noteCreator.generatePreviews(this.state.parsedData.data, this.state.template, 3);

		if (previews.length > 0) {
			container.createEl('h4', { text: 'Preview of Notes to be Created' });

			for (const preview of previews) {
				const previewCard = container.createEl('div', { cls: 'note-preview' });
				previewCard.createEl('h5', { text: preview.filename });
				previewCard.createEl('pre', { text: preview.fullContent });
			}
		}
	}

	private async selectFile() {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = '.csv';

		input.onchange = async (e) => {
			const file = (e.target as HTMLInputElement).files?.[0];
			if (file) {
				const content = await this.readFile(file);
				this.state.csvContent = content;
				this.state.csvFilename = file.name;

				// Parse CSV
				const parseResult = CsvParserService.parsePreview(content, 5);
				this.state.parsedData = parseResult;

				if (!parseResult.success) {
					new Notice(`Failed to parse CSV: ${parseResult.errors.join(', ')}`);
				}

				this.renderCurrentStep();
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

	private canProceedToNextStep(): boolean {
		switch (this.state.currentStep) {
			case ImportStep.FILE_SELECTION:
				return !!(this.state.csvContent && (this.state.template || this.state.isNewTemplate));
			case ImportStep.COLUMN_MAPPING:
				return !!(this.state.template && this.state.template.name);
			case ImportStep.IMPORT_OPTIONS:
				return !!this.state.options;
			case ImportStep.PREVIEW_IMPORT:
				return false; // This is the last step
			default:
				return false;
		}
	}

	private goToPreviousStep() {
		if (this.state.currentStep > ImportStep.FILE_SELECTION) {
			this.state.currentStep--;

			// Skip column mapping if not creating new template
			if (this.state.currentStep === ImportStep.COLUMN_MAPPING && !this.state.isNewTemplate) {
				this.state.currentStep--;
			}

			this.renderCurrentStep();
		}
	}

	private goToNextStep() {
		if (this.state.currentStep < ImportStep.PREVIEW_IMPORT) {
			this.state.currentStep++;

			// Skip column mapping if not creating new template
			if (this.state.currentStep === ImportStep.COLUMN_MAPPING && !this.state.isNewTemplate) {
				this.state.currentStep++;
			}

			this.renderCurrentStep();
		}
	}

	private async performImport() {
		if (!this.state.parsedData || !this.state.template || !this.state.options) {
			new Notice('Missing required data for import');
			return;
		}

		// Save template if it's new
		if (this.state.isNewTemplate) {
			try {
				const savedTemplate = await this.templateService.createTemplate({
					name: this.state.template.name,
					titleColumn: this.state.template.titleColumn,
					columns: this.state.template.columns,
					destinationFolder: this.state.options?.destinationFolder || ''
				});
				this.state.template = savedTemplate;
				this.state.options.template = savedTemplate;
			} catch (error) {
				new Notice(`Failed to save template: ${error.message}`);
				return;
			}
		}

		// Remember this template as last used
		await this.templateService.setLastUsedTemplate(this.state.template.id);

		// Start import with progress
		const notice = new Notice('Starting import...', 0);

		try {
			const result = await this.noteCreator.createNotes(
				this.state.parsedData.data,
				this.state.template,
				this.state.options?.destinationFolder || '',
				this.state.options?.overwriteExisting || false,
				(current, total) => {
					notice.setMessage(`Importing notes: ${current}/${total}`);
				}
			);

			notice.hide();

			// Show results
			const successCount = result.successful.length;
			const failedCount = result.failed.length;
			const skippedCount = result.skipped.length;

			if (successCount > 0) {
				new Notice(`Successfully imported ${successCount} notes`);
			}
			if (skippedCount > 0) {
				new Notice(`Skipped ${skippedCount} existing notes`);
			}
			if (failedCount > 0) {
				new Notice(`Failed to import ${failedCount} notes`);
			}

			this.close();

		} catch (error) {
			notice.hide();
			new Notice(`Import failed: ${error.message}`);
		}
	}
}