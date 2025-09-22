# File Upload Take Home Test

A full-stack application for uploading files and searching through their contents, built with Express.js backend and React frontend with TypeScript and Tailwind CSS.

This solution consists of a backend and frontend application, basically it provided featire for uploadig and searching files in PDF, DOCX, JSON, HTML, CSS, JS formats.

## 📋 Specifications

1. **File Upload**
   - Support file formats (TXT, PDF, DOCX, JSON, HTML, CSS, JS, etc.)
   - Optional descriptions to files for better organization
   - Files are sored on the server. For futire enhancement use some cloud provider (AWS S3, GCP Storage, etc)

2. **File Listing**
   - File list
   - File metadata (name, size, type, upload date)
   - Actions 
      - Download file
      - Delete file

3. **Content Search**
   - File content search
   - SAlso, it searches in filenames and descriptions
   - Highlight matching terms in results
   - Show context snippets for matches
   - Case-insensitive search

4. **UX**
   - Clean, modern interface with Tailwind CSS
   - Responsive design for all screen sizes
   - Real-time feedback for all actions
   - Error handling and user-friendly messages

### Technical Design Decisions

#### Why These Technologies?

**Backend (Express.js + Node.js)**
- **Express.js**: Lightweight, flexible framework perfect for REST APIs
- **Multer**: Industry-standard for handling multipart/form-data file uploads
   - file format settings
   - file limit settings
- **PDF-Parse**: 
   - Parse PDF files: https://www.npmjs.com/package/pdf-parser
- **Mammoth**: 
   - Parse Docx files: https://github.com/mwilliamson/mammoth.js
- **File-based storage**: Simple, effective for proof-of-concept (easily upgradeable to S3/cloud storage)

**Frontend**
- **React**
- **TypeScript**
- **Tailwind CSS**
- **Axios**
   Auto JSON
   Better errors
   Interceptors built-in
   Easy timeouts
   Node/browser support
   Auto body stringify
   Progress tracking

#### Architecture Choices

1. **RESTful API Design**
   - Endpoints for each operation
   - HTTP status codes

2. **Content Search**
   - Extract text on upload for faster searching
   - Store extracted content in metadata
   - Support multiple file formats

3. **Search Implementation**
   - In-memory search for speed (In future we can enhance to Elasticsearch/Solr)
   - Multi fields search (content, filename, description)

## 🚀 Getting Started

### Prerequisites

- Node

### Installation

1. **Clone the repository**
```bash
cd take-home
git clone https://github.com/marcoscelio/fileupload
```

2. **Install Backend Dependencies**
```bash
cd backend
npm install
```

3. **Install Frontend Dependencies**
```bash
cd ../frontend
npm install
```

### Running the Application

1. **Backend**
```bash
# For prod
npm start
# for dev
npm run dev
```
The server will start on http://localhost:5001

2. **Frontend**
```bash
# In the frontend directory
npm start
```
The application will open at http://localhost:3000

## 🔌 API

### Upload File
- **POST** `/api/upload`
- **Body**: FormData with `file` and optional `description`
- **Response**: File metadata

### Get All Files
- **GET** `/api/files`
- **Response**: Array of file metadata

### Delete File
- **DELETE** `/api/files/:id`
- **Response**: Success message

### Search Files
- **POST** `/api/search`
- **Body**: `{ query: string }`
- **Response**: Array of matching files with snippets

### Download File
- **GET** `/api/download/:id`
- **Response**: File download

## 🔧 Notes

### Backend Configuration

The backend server runs on port 5001 by default. WE can set it in `backend/server.js`:

Ex: 
```javascript
const PORT = 5555;
```

### File Limit
Maximum file size is set to 10MB in `backend/server.js`:

```javascript
const upload = multer({ 
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // <--- 10MB
  }
});
```