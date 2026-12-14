require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Book = require('../models/Book');
const { uploadBufferToGridFS } = require('../config/gridfs');

// Minimal valid 1x1 PNG buffer used as fallback when no local image assets are provided
const FALLBACK_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const DEMO_BOOKS = [
  {
    title: 'The Silent Horizon',
    author: 'Nadia Perera',
    description: 'A literary novel following a coastal archivist uncovering forgotten family letters.',
    category: 'Fiction',
    format: 'Hardcover',
    availableCopies: 5,
    rentalFee: 300,
  },
  {
    title: 'Echoes of Kandy',
    author: 'Rohan Wijesinghe',
    description: 'Historical fiction set in the hill country exploring memory, craft, and resilience.',
    category: 'Fiction',
    format: 'Paperback',
    availableCopies: 4,
    rentalFee: 200,
  },
  {
    title: 'Midnight on Galle Face',
    author: 'Kavindu Jayasuriya',
    description: 'A fast-paced mystery novel tracing a missing manuscript across Colombo.',
    category: 'Fiction',
    format: 'E-Book',
    availableCopies: 10,
    rentalFee: 150,
  },
  {
    title: 'The Glass Lighthouse',
    author: 'Elena Vance',
    description: 'An atmospheric novel about solitude, storm-watching, and second chances.',
    category: 'Fiction',
    format: 'Hardcover',
    availableCopies: 0,
    rentalFee: 300,
  },
  {
    title: 'Beyond the Monsoon',
    author: 'Tharindu Silva',
    description: 'Contemporary fiction examining friendship and ambition among young engineers.',
    category: 'Fiction',
    format: 'Paperback',
    availableCopies: 6,
    rentalFee: 200,
  },
  {
    title: 'Architect of Tomorrow: A Biography',
    author: 'Dr. Ananda Gunasekara',
    description: 'An insightful biography chronicling the life and public service of a pioneering educator.',
    category: 'Non-Fiction',
    format: 'Hardcover',
    availableCopies: 4,
    rentalFee: 350,
  },
  {
    title: 'Notes from a Quiet Observatory',
    author: 'Clara Lindqvist',
    description: 'A personal biography and memoir reflecting on decades of astronomical research.',
    category: 'Non-Fiction',
    format: 'Paperback',
    availableCopies: 3,
    rentalFee: 220,
  },
  {
    title: 'Atomic Habits for Deep Focus',
    author: 'Marcus Sterling',
    description: 'A practical self-help guide to building distraction-free study and work routines.',
    category: 'Non-Fiction',
    format: 'Paperback',
    availableCopies: 7,
    rentalFee: 250,
  },
  {
    title: 'The Resilient Mind: Self-Help Workbook',
    author: 'Ayesha Fernando',
    description: 'Actionable self-help strategies for stress management, clarity, and daily momentum.',
    category: 'Non-Fiction',
    format: 'E-Book',
    availableCopies: 12,
    rentalFee: 150,
  },
  {
    title: 'How Modern Cities Breathe',
    author: 'David Okafor',
    description: 'Non-fiction exploration of urban transit, green spaces, and sustainable neighborhoods.',
    category: 'Non-Fiction',
    format: 'Hardcover',
    availableCopies: 2,
    rentalFee: 300,
  },
  {
    title: 'Calm Amidst Chaos',
    author: 'Kenji Takahashi',
    description: 'A concise self-help handbook on mindful decision-making and emotional balance.',
    category: 'Non-Fiction',
    format: 'Paperback',
    availableCopies: 0,
    rentalFee: 200,
  },
  {
    title: 'Data Structures & Algorithms Textbook',
    author: 'Prof. S. Ratnayake',
    description: 'Comprehensive academic textbook covering trees, graphs, dynamic programming, and complexity.',
    category: 'Academic',
    format: 'Hardcover',
    availableCopies: 6,
    rentalFee: 400,
  },
  {
    title: 'Database Systems & Transaction Design',
    author: 'Dr. M. Wickramasinghe',
    description: 'Academic textbook on relational modeling, indexing, document stores, and ACID guarantees.',
    category: 'Academic',
    format: 'Paperback',
    availableCopies: 5,
    rentalFee: 300,
  },
  {
    title: 'Computer Networks Essentials',
    author: 'Hannah Brooks',
    description: 'Structured academic textbook explaining TCP/IP, routing, DNS, and transport security.',
    category: 'Academic',
    format: 'E-Book',
    availableCopies: 15,
    rentalFee: 180,
  },
  {
    title: 'Linear Algebra & Applied Calculus',
    author: 'Prof. R. Subramanian',
    description: 'University-level textbook with worked examples for computing and engineering students.',
    category: 'Academic',
    format: 'Hardcover',
    availableCopies: 3,
    rentalFee: 380,
  },
  {
    title: 'Operating Systems Principles',
    author: 'Liam McAllister',
    description: 'Academic guide to process scheduling, virtual memory, concurrency, and file systems.',
    category: 'Academic',
    format: 'Paperback',
    availableCopies: 4,
    rentalFee: 320,
  },
  {
    title: 'Software Architecture Fundamentals',
    author: 'Dilani Karunaratne',
    description: 'Academic reference on modular monoliths, REST APIs, caching, and system reliability.',
    category: 'Academic',
    format: 'E-Book',
    availableCopies: 9,
    rentalFee: 180,
  },
  {
    title: 'Chronicles of Iron & Ink: Comic Vol. 1',
    author: 'Zack Morales',
    description: 'Illustrated adventure comic following a young courier in a sky-harbor metropolis.',
    category: 'Comics',
    format: 'Paperback',
    availableCopies: 8,
    rentalFee: 200,
  },
  {
    title: 'Starlight Rangers: Comic Omnibus',
    author: 'Mei-Ling Zhou',
    description: 'Action-packed comic collection featuring space explorers defending outer colonies.',
    category: 'Comics',
    format: 'Hardcover',
    availableCopies: 4,
    rentalFee: 300,
  },
  {
    title: 'Detective K: Midnight Cases Comic',
    author: 'Arjun Nair',
    description: 'Noir detective comic series set in a rain-soaked port city.',
    category: 'Comics',
    format: 'Paperback',
    availableCopies: 5,
    rentalFee: 200,
  },
  {
    title: 'Pixel Knight: Comic Issue #4',
    author: 'Samira Al-Mansoor',
    description: 'Playful sci-fi comic about a retro arcade hero trapped inside a modern console.',
    category: 'Comics',
    format: 'E-Book',
    availableCopies: 11,
    rentalFee: 120,
  },
  {
    title: 'Legends of the Emerald Isle: Comic',
    author: 'Owen Gallagher',
    description: 'Folklore-inspired comic anthology blending myth, humor, and bold line art.',
    category: 'Comics',
    format: 'Paperback',
    availableCopies: 2,
    rentalFee: 220,
  },
];

/**
 * Loads an image buffer for a given book index from backend/assets if present,
 * or falls back to a valid PNG buffer so seeding works out of the box.
 */
const resolveCoverAsset = (index) => {
  const assetsDir = path.join(__dirname, '..', 'assets');
  if (fs.existsSync(assetsDir)) {
    const files = fs
      .readdirSync(assetsDir)
      .filter((file) => /\.(jpg|jpeg|png|webp)$/i.test(file));

    if (files.length > 0) {
      const chosenFile = files[index % files.length];
      const fullPath = path.join(assetsDir, chosenFile);
      const ext = path.extname(chosenFile).toLowerCase();
      const mimeMap = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
      };

      return {
        buffer: fs.readFileSync(fullPath),
        filename: chosenFile,
        contentType: mimeMap[ext] || 'image/jpeg',
      };
    }
  }

  return {
    buffer: FALLBACK_PNG_BUFFER,
    filename: `book-cover-${index + 1}.png`,
    contentType: 'image/png',
  };
};

const seedBooks = async () => {
  try {
    await connectDB();

    // Clear existing books before re-seeding to keep development data idempotent
    await Book.deleteMany({});

    for (let i = 0; i < DEMO_BOOKS.length; i += 1) {
      const item = DEMO_BOOKS[i];
      const asset = resolveCoverAsset(i);

      // Upload cover image into MongoDB GridFS
      const coverMeta = await uploadBufferToGridFS(
        asset.buffer,
        asset.filename,
        asset.contentType
      );

      await Book.create({
        ...item,
        coverImage: coverMeta,
      });
    }

    console.log(`Successfully seeded ${DEMO_BOOKS.length} books with GridFS cover images.`);
  } catch (error) {
    console.error('Seed error:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedBooks();