import * as Papa from 'papaparse';
import { CsvParseResult } from '../types';

/**
 * Configuration options for CSV parsing
 */
export interface CsvParseOptions {
	/** Whether the CSV has headers in the first row */
	header?: boolean;
	/** Skip empty lines */
	skipEmptyLines?: boolean;
	/** Maximum number of rows to parse (for previews) */
	maxRows?: number;
	/** Delimiter character(s) to use */
	delimiter?: string;
	/** Quote character */
	quoteChar?: string;
	/** Escape character */
	escapeChar?: string;
}

/**
 * Service for parsing CSV files using Papa Parse
 */
export class CsvParserService {
	/**
	 * Default parsing options
	 */
	private static readonly DEFAULT_OPTIONS: CsvParseOptions = {
		header: true,
		skipEmptyLines: true,
		delimiter: '',  // Auto-detect
		quoteChar: '"',
		escapeChar: '"'
	};

	/**
	 * Parse CSV content and return structured result
	 */
	static parseContent(content: string, options: CsvParseOptions = {}): CsvParseResult {
		const parseOptions = { ...this.DEFAULT_OPTIONS, ...options };

		try {
			// Validate input
			if (!content || content.trim() === '') {
				return {
					success: false,
					data: [],
					headers: [],
					errors: ['CSV content is empty'],
					preview: []
				};
			}

			// Parse with Papa Parse
			const parseResult = Papa.parse(content, {
				header: parseOptions.header,
				skipEmptyLines: parseOptions.skipEmptyLines,
				delimiter: parseOptions.delimiter || '',
				quoteChar: parseOptions.quoteChar || '"',
				escapeChar: parseOptions.escapeChar || '"',
				dynamicTyping: false,  // Keep all values as strings for consistency
			}) as Papa.ParseResult<Record<string, string>>;

			// Check for parsing errors
			const errors: string[] = [];
			if (parseResult.errors && parseResult.errors.length > 0) {
				for (const error of parseResult.errors) {
					errors.push(`Row ${error.row}: ${error.message}`);
				}
			}

			// Extract data
			let data = parseResult.data as Record<string, string>[];

			// Filter out completely empty rows
			data = data.filter(row => {
				return Object.values(row).some(value => value && value.trim() !== '');
			});

			// Limit rows if maxRows is specified
			if (parseOptions.maxRows && parseOptions.maxRows > 0) {
				data = data.slice(0, parseOptions.maxRows);
			}

			// Extract headers
			const headers = data.length > 0 ? Object.keys(data[0]) : [];

			// Validate headers
			const headerValidation = this.validateHeaders(headers);
			if (!headerValidation.valid) {
				errors.push(...headerValidation.errors);
			}

			// Generate preview (first 5 rows max)
			const preview = data.slice(0, Math.min(5, data.length));

			// Additional validation
			const dataValidation = this.validateData(data, headers);
			if (!dataValidation.valid) {
				errors.push(...dataValidation.errors);
			}

			return {
				success: errors.length === 0,
				data,
				headers,
				errors,
				preview
			};

		} catch (error) {
			return {
				success: false,
				data: [],
				headers: [],
				errors: [`Failed to parse CSV: ${error.message}`],
				preview: []
			};
		}
	}

	/**
	 * Parse CSV file content and return a preview
	 */
	static parsePreview(content: string, previewRows: number = 5): CsvParseResult {
		return this.parseContent(content, { maxRows: previewRows });
	}

	/**
	 * Detect the delimiter used in CSV content
	 */
	static detectDelimiter(content: string): string {
		if (!content) return ',';

		// Try common delimiters and see which one gives the most consistent results
		const delimiters = [',', ';', '\t', '|'];
		let bestDelimiter = ',';
		let bestScore = 0;

		for (const delimiter of delimiters) {
			const preview = Papa.parse(content, {
				delimiter,
				preview: 10,
				header: false
			});

			if (preview.data && preview.data.length > 1) {
				// Calculate consistency score (similar number of columns per row)
				const rows = preview.data as string[][];
				const columnCounts = rows.map(row => row.length);
				const avgColumns = columnCounts.reduce((a, b) => a + b, 0) / columnCounts.length;
				const variance = columnCounts.reduce((sum, count) => sum + Math.pow(count - avgColumns, 2), 0) / columnCounts.length;
				const score = avgColumns / (1 + variance);  // Favor more columns with less variance

				if (score > bestScore) {
					bestScore = score;
					bestDelimiter = delimiter;
				}
			}
		}

		return bestDelimiter;
	}

	/**
	 * Validate CSV headers
	 */
	private static validateHeaders(headers: string[]): { valid: boolean; errors: string[] } {
		const errors: string[] = [];

		if (headers.length === 0) {
			errors.push('No headers found in CSV');
			return { valid: false, errors };
		}

		// Check for empty headers
		const emptyHeaders = headers.filter(header => !header || header.trim() === '');
		if (emptyHeaders.length > 0) {
			errors.push(`Found ${emptyHeaders.length} empty header(s)`);
		}

		// Check for duplicate headers
		const headerSet = new Set();
		const duplicates: string[] = [];
		for (const header of headers) {
			if (headerSet.has(header)) {
				if (!duplicates.includes(header)) {
					duplicates.push(header);
				}
			} else {
				headerSet.add(header);
			}
		}

		if (duplicates.length > 0) {
			errors.push(`Duplicate headers found: ${duplicates.join(', ')}`);
		}

		// Check for very long headers
		const longHeaders = headers.filter(header => header.length > 100);
		if (longHeaders.length > 0) {
			errors.push(`Very long headers detected (may cause issues): ${longHeaders.slice(0, 3).join(', ')}${longHeaders.length > 3 ? '...' : ''}`);
		}

		return { valid: errors.length === 0, errors };
	}

	/**
	 * Validate CSV data consistency
	 */
	private static validateData(data: Record<string, string>[], headers: string[]): { valid: boolean; errors: string[] } {
		const errors: string[] = [];

		if (data.length === 0) {
			errors.push('No data rows found in CSV');
			return { valid: false, errors };
		}

		// Check for rows with missing columns
		const inconsistentRows: number[] = [];
		for (let i = 0; i < data.length; i++) {
			const row = data[i];
			const rowKeys = Object.keys(row);

			// Check if row has all expected headers
			const missingHeaders = headers.filter(header => !(header in row));
			if (missingHeaders.length > 0) {
				inconsistentRows.push(i + 1);
			}

			// Check for extremely long values that might cause performance issues
			for (const value of Object.values(row)) {
				if (value && value.length > 10000) {
					errors.push(`Row ${i + 1}: Extremely long cell value detected (${value.length} characters)`);
				}
			}
		}

		if (inconsistentRows.length > 0) {
			const displayRows = inconsistentRows.slice(0, 5);
			const moreCount = inconsistentRows.length - displayRows.length;
			errors.push(`Inconsistent column structure in rows: ${displayRows.join(', ')}${moreCount > 0 ? ` and ${moreCount} more` : ''}`);
		}

		// Warn if too many rows (might affect performance)
		if (data.length > 10000) {
			errors.push(`Large dataset detected (${data.length} rows). Import may take some time.`);
		}

		return { valid: errors.length === 0, errors };
	}

	/**
	 * Clean and normalize CSV column names for use as YAML keys
	 */
	static normalizeColumnName(columnName: string): string {
		if (!columnName) return '';

		return columnName
			.trim()
			// Replace spaces and special characters with underscores
			.replace(/[^a-zA-Z0-9_]/g, '_')
			// Remove multiple consecutive underscores
			.replace(/_+/g, '_')
			// Remove leading/trailing underscores
			.replace(/^_+|_+$/g, '')
			// Convert to camelCase
			.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
			// Ensure it starts with a letter
			.replace(/^[^a-zA-Z]/, 'col_');
	}

	/**
	 * Analyze CSV content and provide insights
	 */
	static analyzeContent(content: string): {
		rowCount: number;
		columnCount: number;
		suggestedDelimiter: string;
		estimatedSize: string;
		hasHeaders: boolean;
		sampleValues: Record<string, string[]>;
	} {
		const delimiter = this.detectDelimiter(content);
		const parseResult = this.parseContent(content, { delimiter, maxRows: 100 });

		const sampleValues: Record<string, string[]> = {};

		// Get sample values for each column
		if (parseResult.success && parseResult.data.length > 0) {
			for (const header of parseResult.headers) {
				const values = parseResult.data
					.map(row => row[header])
					.filter(value => value && value.trim() !== '')
					.slice(0, 3);  // Take first 3 non-empty values
				sampleValues[header] = values;
			}
		}

		return {
			rowCount: parseResult.data.length,
			columnCount: parseResult.headers.length,
			suggestedDelimiter: delimiter,
			estimatedSize: this.formatBytes(content.length),
			hasHeaders: parseResult.headers.length > 0,
			sampleValues
		};
	}

	/**
	 * Format bytes to human readable string
	 */
	private static formatBytes(bytes: number): string {
		if (bytes === 0) return '0 B';
		const k = 1024;
		const sizes = ['B', 'KB', 'MB', 'GB'];
		const i = Math.floor(Math.log(bytes) / Math.log(k));
		return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
	}
}