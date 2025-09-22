const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const app = express();
const PORT = 5001;

// Middleware
app.use(cors());
app.use(express.json());

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
const metadataFile = path.join(__dirname, 'files-metadata.json');

// Initialize storage
(async () => {
  try {
    await fs.mkdir(uploadsDir, { recursive: true });
    // Initialize metadata file if it doesn't exist
    try {
      await fs.access(metadataFile);
    } catch {
      await fs.writeFile(metadataFile, JSON.stringify([]));
    }
  } catch (err) {
    console.error('Error creating uploads directory:', err);
  }
})();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Helper function to extract text from different file types
async function extractTextFromFile(filePath, mimeType) {
  try {
    if (mimeType === 'text/plain') {
      return await fs.readFile(filePath, 'utf-8');
    } else if (mimeType === 'application/pdf') {
      const dataBuffer = await fs.readFile(filePath);
      const pdfData = await pdfParse(dataBuffer);
      return pdfData.text;
    } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } else if (mimeType === 'application/json') {
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.stringify(JSON.parse(content), null, 2);
    } else if (mimeType.startsWith('text/')) {
      return await fs.readFile(filePath, 'utf-8');
    }
    return '';
  } catch (error) {
    console.error('Error extracting text:', error);
    return '';
  }
}

// Helper function to load and save metadata
async function loadMetadata() {
  try {
    const data = await fs.readFile(metadataFile, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveMetadata(metadata) {
  await fs.writeFile(metadataFile, JSON.stringify(metadata, null, 2));
}

// Routes

// Upload file endpoint
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { description } = req.body;
    const fileId = uuidv4();

    // Extract text content for searching
    const filePath = path.join(uploadsDir, req.file.filename);
    const textContent = await extractTextFromFile(filePath, req.file.mimetype);

    // Create file metadata
    const fileMetadata = {
      id: fileId,
      filename: req.file.originalname,
      savedFilename: req.file.filename,
      description: description || '',
      size: req.file.size,
      mimetype: req.file.mimetype,
      content: textContent.toLowerCase(), // Store lowercase for case-insensitive search
      uploadedAt: new Date().toISOString()
    };

    // Load existing metadata and add new file
    const metadata = await loadMetadata();
    metadata.push(fileMetadata);
    await saveMetadata(metadata);

    // Return file info without content
    const { content, ...fileInfo } = fileMetadata;
    res.json({
      message: 'File uploaded successfully',
      file: fileInfo
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Get all files endpoint
app.get('/api/files', async (req, res) => {
  try {
    const metadata = await loadMetadata();
    // Return files without content field
    const files = metadata.map(({ content, ...file }) => file);
    res.json(files);
  } catch (error) {
    console.error('Error fetching files:', error);
    res.status(500).json({ error: 'Failed to fetch files' });
  }
});

// Delete file endpoint
app.delete('/api/files/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const metadata = await loadMetadata();

    const fileIndex = metadata.findIndex(f => f.id === id);
    if (fileIndex === -1) {
      return res.status(404).json({ error: 'File not found' });
    }

    const file = metadata[fileIndex];

    // Delete physical file
    try {
      await fs.unlink(path.join(uploadsDir, file.savedFilename));
    } catch (err) {
      console.error('Error deleting physical file:', err);
    }

    // Remove from metadata
    metadata.splice(fileIndex, 1);
    await saveMetadata(metadata);

    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Search files endpoint
app.post('/api/search', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.trim() === '') {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const searchQuery = query.toLowerCase().trim();
    const metadata = await loadMetadata();

    // Search in file content and description
    const results = metadata
      .filter(file => {
        const contentMatch = file.content && file.content.includes(searchQuery);
        const descriptionMatch = file.description &&
          file.description.toLowerCase().includes(searchQuery);
        const filenameMatch = file.filename.toLowerCase().includes(searchQuery);

        return contentMatch || descriptionMatch || filenameMatch;
      })
      .map(file => {
        // Find the matching snippet
        let snippet = '';
        if (file.content && file.content.includes(searchQuery)) {
          const index = file.content.indexOf(searchQuery);
          const start = Math.max(0, index - 50);
          const end = Math.min(file.content.length, index + searchQuery.length + 50);
          snippet = file.content.substring(start, end);

          if (start > 0) snippet = '...' + snippet;
          if (end < file.content.length) snippet = snippet + '...';
        }

        const { content, ...fileInfo } = file;
        return {
          ...fileInfo,
          snippet,
          matchedIn: []
        };
      });

    // Indicate where the match was found
    results.forEach(result => {
      const file = metadata.find(f => f.id === result.id);
      if (file.content && file.content.includes(searchQuery)) {
        result.matchedIn.push('content');
      }
      if (file.description && file.description.toLowerCase().includes(searchQuery)) {
        result.matchedIn.push('description');
      }
      if (file.filename.toLowerCase().includes(searchQuery)) {
        result.matchedIn.push('filename');
      }
    });

    res.json({
      query,
      count: results.length,
      results
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

// Download file endpoint
app.get('/api/download/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const metadata = await loadMetadata();

    const file = metadata.find(f => f.id === id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    const filePath = path.join(uploadsDir, file.savedFilename);
    
    // Check if file exists on disk
    try {
      await fs.access(filePath);
    } catch (err) {
      console.error('File not found on disk:', file.savedFilename);
      return res.status(404).json({ error: 'File not found on disk' });
    }

    console.log('Downloading file:', file.savedFilename, 'as:', file.filename);

    // Use res.download which handles everything properly
    res.download(filePath, file.filename);
  } catch (error) {
    console.error('Download error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to download file' });
    }
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});