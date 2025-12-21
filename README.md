# CSV Graph Builder - Obsidian Plugin

Transform your CSV data into interconnected notes with wikilinks and structured frontmatter. Create powerful knowledge graphs from spreadsheet data!

## Features

### 🎯 **Core Functionality**
- **CSV Import**: Parse and import CSV files with robust error handling
- **Template System**: Save and reuse column mapping configurations
- **Wikilink Generation**: Automatically convert specified columns to `[[wikilinks]]`
- **YAML Frontmatter**: Generate structured metadata for each note
- **Batch Processing**: Import large datasets with progress tracking

### 🧩 **Template Management**
- **Persistent Templates**: Save column mappings for future use
- **Default Templates**: Pre-built configurations for common use cases (People, Companies, Generic)
- **Template Editor**: Visual interface for creating and editing templates
- **Import/Export**: Share templates as JSON files

### 🎨 **User Experience**
- **Step-by-Step Wizard**: Guided import process with 4 clear steps
- **Live Preview**: See exactly what notes will be created before importing
- **Column Mapping**: Visual interface for configuring CSV-to-note conversion
- **Error Validation**: Comprehensive validation and helpful error messages

## Installation

1. Download the plugin files to your Obsidian vault's `.obsidian/plugins/csv-graph-builder/` directory
2. Enable the plugin in Obsidian Settings → Community Plugins
3. Start importing CSV files using the ribbon icon or command palette

## Usage Guide

### Quick Start

1. **Click the CSV icon** in the left ribbon or use `Cmd/Ctrl+P` → "Import CSV File"
2. **Select your CSV file** and choose an existing template or create a new one
3. **Configure column mappings** (for new templates) - specify which columns become wikilinks
4. **Set import options** like destination folder and overwrite preferences
5. **Preview and import** - see a preview of generated notes before final import

### Template Configuration

#### Column Mapping Options
- **CSV Column**: The source column from your CSV file
- **YAML Key**: The property name in the note's frontmatter
- **Create Wikilink**: Convert values to `[[wikilinks]]` for graph connections
- **Include in Body**: Also display the value in the note's body content
- **Relationship Type**: Semantic label (e.g., "works_at", "knows", "related_to")

#### Example CSV Input
```csv
Name,Company,Manager,Department,Skills
John Smith,Acme Corp,Jane Doe,Engineering,"Python;JavaScript;TypeScript"
Alice Johnson,TechStart,Bob Wilson,Product,"Figma;SQL;Analytics"
```

#### Generated Note Example
```markdown
---
company: "[[Acme Corp]]"
manager: "[[Jane Doe]]"
department: Engineering
skills: ["[[Python]]", "[[JavaScript]]", "[[TypeScript]]"]
---

# John Smith

**Works At:** [[Acme Corp]]
**Reports To:** [[Jane Doe]]
**Department:** Engineering
```

## Advanced Features

### Semicolon-Separated Values
The plugin automatically handles semicolon-separated values in CSV cells:
- `"Python;JavaScript;React"` becomes `["[[Python]]", "[[JavaScript]]", "[[React]]"]`
- Perfect for tags, skills, categories, and multi-value fields

### Template Types
- **People Template**: Name, Company, Manager, Department, Skills
- **Companies Template**: Company, Industry, Size, Location, Founded
- **Generic Template**: Name, Category, Tags, Description

### Settings & Configuration
Access plugin settings via **Settings → CSV Graph Builder**:
- **Default folder**: Set where imported notes are created
- **Wikilink format**: Choose between `[[Link]]` or `[[Link|Alias]]`
- **Preview options**: Configure preview display settings
- **Template management**: Edit, delete, export, and import templates

## Commands

| Command | Description |
|---------|-------------|
| `Import CSV File` | Open the main import wizard |
| `Create People Template` | Quick setup for people/contacts |
| `Create Companies Template` | Quick setup for organizations |
| `Create Generic Template` | Quick setup for general data |
| `Export Templates` | Download all templates as JSON |

## File Structure

The plugin creates a clean, organized structure:
```
your-vault/
├── your-imported-notes/
│   ├── John Smith.md
│   ├── Alice Johnson.md
│   └── ...
└── .obsidian/
    └── plugins/
        └── csv-graph-builder/
            └── data.json  (templates & settings)
```

## Tips & Best Practices

### 📋 **CSV Preparation**
- Ensure your CSV has clear, descriptive headers
- Use semicolons (`;`) to separate multiple values in a single cell
- Avoid special characters in values that will become filenames

### 🎯 **Template Design**
- Use wikilinks for entities you want to connect (people, companies, concepts)
- Include important metadata in YAML frontmatter for filtering and querying
- Choose meaningful relationship types for semantic connections

### 📊 **Graph Building**
- Import related datasets with consistent naming for automatic linking
- Use the same entity names across different CSV files for cross-linking
- Enable the Graph View plugin to visualize your connections

### 🔄 **Workflow Integration**
- Export data from your favorite tools (CRM, HR systems, project management)
- Use templates to maintain consistency across imports
- Leverage Obsidian's search, tags, and graph features with your imported data

## Troubleshooting

### Common Issues

**CSV Won't Parse**
- Check that your file is valid CSV format
- Ensure headers don't contain special characters
- Try different delimiter settings if auto-detection fails

**Notes Not Linking**
- Verify that wikilink option is enabled for relevant columns
- Check that entity names are consistent across your data
- Use exact name matching (case-sensitive)

**Template Errors**
- Ensure all required fields are filled
- Check that YAML keys are valid (letters, numbers, underscores only)
- Verify that title column exists in your CSV

### Need Help?
- Check the plugin settings for configuration options
- Use the preview feature to test before importing large datasets
- Start with default templates and modify as needed

## Development

This project uses TypeScript and the Obsidian Plugin API.

### Setup
```bash
npm install
npm run dev    # Development build with watch mode
npm run build  # Production build
```

### Technical Stack
- **TypeScript**: Type-safe development
- **Papa Parse**: Robust CSV parsing
- **Obsidian API**: Native vault integration
- **ESBuild**: Fast bundling

## License

MIT License - Feel free to modify and distribute as needed.

---

**Happy note building! 📝✨**

Transform your spreadsheet data into a powerful, interconnected knowledge graph with CSV Graph Builder.
