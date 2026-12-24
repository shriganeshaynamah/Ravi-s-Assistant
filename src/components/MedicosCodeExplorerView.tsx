import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Code2,
  Folder,
  FolderOpen,
  FileCode2,
  FileText,
  Copy,
  Check,
  Download,
  Search,
  ChevronRight,
  ChevronDown,
  Package,
  RefreshCw,
  WrapText,
  Hash,
} from 'lucide-react';

interface MedicosCodeExplorerViewProps {
  isDark?: boolean;
}

interface CodeFileSpec {
  id: string;
  folder: string;
  fileName: string;
  path: string;
  language: string;
  description: string;
  load: () => Promise<string>;
}

// Helper: cleanly strip LifeOS Financial Solver from RaviAssistantView.tsx
function stripLifeOSSolverFromRaviAssistant(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');

  // Locate key boundaries dynamically so this always stays in sync with the live file
  const importStorageIdx = lines.findIndex((l) =>
    l.includes("from '../services/storage'")
  );
  const typeImportStartIdx = lines.findIndex((l) => l.trim() === 'import type {');
  const typeImportEndIdx = lines.findIndex((l) => l.includes("from '../types';"));
  const featureTabIdx = lines.findIndex((l) =>
    l.includes("from './HamburgerDrawer'")
  );
  const analyzeImportIdx = lines.findIndex((l) => l.trim() === 'analyzeLifeOSData,');
  const propsStartIdx = lines.findIndex((l) =>
    l.startsWith('interface RaviAssistantViewProps')
  );
  const medicsDraftStartIdx = lines.findIndex((l) =>
    l.includes('// Medics Section State')
  );
  const useEffectMedicsIdx = lines.findIndex((l) =>
    l.includes("if (activeTab === 'medics' && !isShlokaAISourced")
  );
  const topBannerReturnIdx = lines.findIndex((l) => l.trim() === 'return (');
  // Find the main JSX `return (` right after `if (showPrescriptionPad && medicsResult)`
  const rxPadIdx = lines.findIndex((l) =>
    l.includes('if (showPrescriptionPad && medicsResult)')
  );
  const mainReturnIdx =
    rxPadIdx >= 0
      ? lines.findIndex((l, idx) => idx > rxPadIdx && l.trim() === 'return (')
      : topBannerReturnIdx;
  const section2MarkerIdx = lines.findIndex((l) =>
    l.includes("{activeTab === 'medics' && (")
  );

  // If markers are missing for any reason, return original source safely
  if (
    propsStartIdx < 0 ||
    medicsDraftStartIdx < 0 ||
    mainReturnIdx < 0 ||
    section2MarkerIdx < 0
  ) {
    return raw;
  }

  // 1. Clean imports header
  const headerLines = lines.slice(0, propsStartIdx).filter((_, idx) => {
    if (idx === importStorageIdx) return false;
    if (idx === featureTabIdx) return false;
    if (idx === analyzeImportIdx) return false;
    if (
      typeImportStartIdx >= 0 &&
      typeImportEndIdx >= typeImportStartIdx &&
      idx >= typeImportStartIdx &&
      idx <= typeImportEndIdx
    ) {
      return false;
    }
    return true;
  });

  // Remove unused LifeOS-only Lucide icons
  const cleanHeader = headerLines
    .join('\n')
    .replace(/\n\s*Brain,/, '')
    .replace(/\n\s*CreditCard,/, '')
    .replace(/\n\s*TrendingUp,/, '')
    .replace(/\n\s*DollarSign,/, '')
    .replace(/\n\s*AlertTriangle,/, '')
    .replace(/\n\s*Send,/, '')
    .replace(/\n\s*Zap,/, '')
    .replace(/\n\s*ArrowRight,/, '');

  // 2. Standalone localStorage helpers + Medicos-only component signature
  const standaloneHelpers = `
// Standalone localStorage helpers (replace with your own storage if needed)
const getStoredData = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const setStoredData = <T,>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
};

interface MedicosAssistantViewProps {
  isDark?: boolean;
}

export const RaviAssistantView: React.FC<MedicosAssistantViewProps> = ({
  isDark = false,
}) => {
`;

  // 3. Medicos state + handlers (from `// Medics Section State` up to main `return (`)
  const medicsBodyLines = lines.slice(medicsDraftStartIdx, mainReturnIdx);
  const cleanedMedicsBody = medicsBodyLines
    .join('\n')
    .replace(
      /useEffect\(\(\) => \{\s*if \(activeTab === 'medics' && !isShlokaAISourced && !isSearchingShlokaAI\) \{\s*void handleSearchShlokaWithAI\(\);\s*\}\s*\/\/ eslint-disable-next-line react-hooks\/exhaustive-deps\s*\}, \[activeTab\]\);/,
      `useEffect(() => {\n    if (!isShlokaAISourced && !isSearchingShlokaAI) {\n      void handleSearchShlokaWithAI();\n    }\n    // eslint-disable-next-line react-hooks/exhaustive-deps\n  }, []);`
    );

  // 4. Medicos-only JSX header + Section 2 JSX
  const medicsBanner = `  return (
    <div className="space-y-4 pb-28 animate-in fade-in">
      {/* Top Banner — Medicos Area Only */}
      <div className="p-4 rounded-3xl bg-linear-to-r from-emerald-600 via-teal-700 to-slate-900 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-36 h-36 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 p-0.5 shadow-md flex items-center justify-center shrink-0">
            <Bot className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight">Ravi’s Medicos Assistant</h2>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-400/30 text-emerald-200 border border-emerald-400/40">
                AI Shloka &amp; Clinical Engine
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/90 font-medium mt-0.5">
              Ayurvedic Samhita Shlokas, Prakriti Assessment, Differential Diagnosis &amp; Prescription Pad
            </p>
          </div>
        </div>
      </div>

      {/* SECTION: MEDICOS (AYURVEDIC TEXTBOOKS & MODERN MEDICINE) */}
      {true && (`;

  const restOfJsx = lines.slice(section2MarkerIdx + 1).join('\n');

  // Suppress unused variable warnings if line lookup wasn't needed
  void useEffectMedicsIdx;

  return `${cleanHeader}\n${standaloneHelpers}\n${cleanedMedicsBody}\n\n${medicsBanner}\n${restOfJsx}`;
}

// Helper: cleanly strip LifeOS Financial Solver & Personal Chat from geminiMedical.ts
function stripLifeOSFromGeminiMedical(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');

  const typeImportStartIdx = lines.findIndex((l) => l.trim() === 'import type {');
  const typeImportEndIdx = lines.findIndex((l) => l.includes("from '../types';"));
  const lifeOSStartIdx = lines.findIndex((l) =>
    l.includes('LifeOS Comprehensive Tracker & Strategic Problem Solver')
  );
  const aiShlokaStartIdx = lines.findIndex((l) =>
    l.includes('export interface AIShlokaSearchResult')
  );

  if (lifeOSStartIdx < 0 || aiShlokaStartIdx < 0) {
    return raw;
  }

  // Adjust start back 1 line to include the opening `/**` comment line
  const cutStart =
    lifeOSStartIdx > 0 && lines[lifeOSStartIdx - 1].trim() === '/**'
      ? lifeOSStartIdx - 1
      : lifeOSStartIdx;

  const topPart = lines.slice(0, cutStart).filter((_, idx) => {
    if (
      typeImportStartIdx >= 0 &&
      typeImportEndIdx >= typeImportStartIdx &&
      idx >= typeImportStartIdx &&
      idx <= typeImportEndIdx
    ) {
      return false;
    }
    return true;
  });

  const bottomPart = lines.slice(aiShlokaStartIdx);

  return `${topPart.join('\n')}\n\n${bottomPart.join('\n')}`;
}

// Helper: generate standalone backend server.ts with only Medicos & AI Shloka Search routes
function buildStandaloneMedicosServer(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const medicalStartIdx = lines.findIndex((l) =>
    l.includes("app.post('/api/gemini/medical'")
  );
  const assetLinksIdx = lines.findIndex((l) =>
    l.includes('// Android TWA Digital Asset Links endpoint')
  );

  if (medicalStartIdx < 0 || assetLinksIdx < 0) {
    return raw;
  }

  const routeStart =
    medicalStartIdx > 0 && lines[medicalStartIdx - 1].includes('Server-side Gemini')
      ? medicalStartIdx - 1
      : medicalStartIdx;

  const medicosRoutes = lines.slice(routeStart, assetLinksIdx).join('\n');

  return `import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

${medicosRoutes}

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(\`Medicos Server running on http://0.0.0.0:\${PORT}\`);
  });
}

startServer();
`;
}

const README_SETUP_CONTENT = `# Ravi’s Medicos Assistant — Standalone Copy-Paste Setup

Includes ONLY the clinical & Ayurvedic modules (LifeOS Financial Solver is excluded):
- Medicos Area (60+ disease presets, custom search, Acharya selector)
- AI Samhita Shloka Search (Devanagari, transliteration, Samhita ref, meaning)
- Prakriti, Agni & Kostha Assessment Modal
- Differential Diagnosis (Vyavacchedaka Nidana) & Prashna Pariksha Modal
- Printable / Downloadable Prescription Pad (PNG export)
- Classical Acharya Protocols, Modern Pharmacotherapy & Investigation Guides
- Backend Express + Gemini API endpoints (/api/gemini/medical & /api/gemini/shloka-search)

## 1. Folder Structure
\`\`\`
src/
  components/
    RaviAssistantView.tsx          # Main Medicos Area (LifeOS Solver removed)
    PrakritiAssessmentModal.tsx    # Prakriti / Agni / Kostha quiz popup
    DifferentialDiagnosisModal.tsx # Differential Diagnosis & Prashna Pariksha popup
    PrescriptionPadView.tsx        # Printable & downloadable Rx pad
  services/
    geminiMedical.ts               # AI Medical Analysis + AI Shloka Search (LifeOS removed)
  utils/
    prashnaQuickAnswers.ts         # Quick-fill answers for Prashna Pariksha questions
  data/
    clinicalDiseasePresets.ts      # 60+ A-Z clinical disease presets
    acharyaProtocols.ts            # Main Acharya protocol lookup
    acharyaDiseaseProtocolsPart1.ts
    acharyaDiseaseProtocolsPart2.ts
    acharyaDiseaseProtocolsPart3.ts
    modernPharmacotherapyData.ts   # Modern pharmacology mapping
backend/
  server.ts                        # Standalone Express + Gemini API server
\`\`\`

## 2. Install Dependencies
\`\`\`bash
npm install react react-dom lucide-react html2canvas express dotenv @google/genai
npm install -D @types/express @types/node tsx
\`\`\`

## 3. Environment Variable (.env)
\`\`\`env
GEMINI_API_KEY=your_gemini_api_key_here
\`\`\`

## 4. Usage in React App
\`\`\`tsx
import { RaviAssistantView } from './components/RaviAssistantView';

export default function App() {
  return <RaviAssistantView isDark={false} />;
}
\`\`\`

## 5. Run Server (for Live AI Medical & Shloka Search)
\`\`\`bash
npx tsx server.ts
\`\`\`
`;

const CODE_FILES: CodeFileSpec[] = [
  {
    id: 'ravi-assistant',
    folder: 'src/components',
    fileName: 'RaviAssistantView.tsx',
    path: 'src/components/RaviAssistantView.tsx',
    language: 'tsx',
    description: 'Main Medicos Area UI, AI Shloka Search bar, Acharya selector & results (LifeOS Solver removed)',
    load: async () => {
      const mod = await import('./RaviAssistantView.tsx?raw');
      return stripLifeOSSolverFromRaviAssistant(mod.default);
    },
  },
  {
    id: 'prakriti-modal',
    folder: 'src/components',
    fileName: 'PrakritiAssessmentModal.tsx',
    path: 'src/components/PrakritiAssessmentModal.tsx',
    language: 'tsx',
    description: 'Interactive Prakriti, Agni & Kostha assessment questionnaire modal',
    load: async () => (await import('./PrakritiAssessmentModal.tsx?raw')).default,
  },
  {
    id: 'ddx-modal',
    folder: 'src/components',
    fileName: 'DifferentialDiagnosisModal.tsx',
    path: 'src/components/DifferentialDiagnosisModal.tsx',
    language: 'tsx',
    description: 'Differential Diagnosis (Vyavacchedaka Nidana) & Prashna Pariksha clinical guide modal',
    load: async () => (await import('./DifferentialDiagnosisModal.tsx?raw')).default,
  },
  {
    id: 'prescription-pad',
    folder: 'src/components',
    fileName: 'PrescriptionPadView.tsx',
    path: 'src/components/PrescriptionPadView.tsx',
    language: 'tsx',
    description: 'Printable, shareable & PNG-downloadable clinical Prescription Pad',
    load: async () => (await import('./PrescriptionPadView.tsx?raw')).default,
  },
  {
    id: 'gemini-medical',
    folder: 'src/services',
    fileName: 'geminiMedical.ts',
    path: 'src/services/geminiMedical.ts',
    language: 'ts',
    description: 'AI Medical Analysis, AI Shloka Search, lab guides & clinical DB (LifeOS Solver removed)',
    load: async () => {
      const mod = await import('../services/geminiMedical.ts?raw');
      return stripLifeOSFromGeminiMedical(mod.default);
    },
  },
  {
    id: 'prashna-answers',
    folder: 'src/utils',
    fileName: 'prashnaQuickAnswers.ts',
    path: 'src/utils/prashnaQuickAnswers.ts',
    language: 'ts',
    description: 'Question-specific quick answer buttons for Prashna Pariksha',
    load: async () => (await import('../utils/prashnaQuickAnswers.ts?raw')).default,
  },
  {
    id: 'disease-presets',
    folder: 'src/data',
    fileName: 'clinicalDiseasePresets.ts',
    path: 'src/data/clinicalDiseasePresets.ts',
    language: 'ts',
    description: '60+ A-Z Ayurvedic & Modern disease presets',
    load: async () => (await import('../data/clinicalDiseasePresets.ts?raw')).default,
  },
  {
    id: 'acharya-protocols',
    folder: 'src/data',
    fileName: 'acharyaProtocols.ts',
    path: 'src/data/acharyaProtocols.ts',
    language: 'ts',
    description: 'Core Acharya protocol lookup (Charaka, Sushruta, Vagbhata, Chakradatta, Sharangadhara)',
    load: async () => (await import('../data/acharyaProtocols.ts?raw')).default,
  },
  {
    id: 'acharya-part1',
    folder: 'src/data',
    fileName: 'acharyaDiseaseProtocolsPart1.ts',
    path: 'src/data/acharyaDiseaseProtocolsPart1.ts',
    language: 'ts',
    description: 'Disease-wise Acharya Samhita protocols (Part 1)',
    load: async () => (await import('../data/acharyaDiseaseProtocolsPart1.ts?raw')).default,
  },
  {
    id: 'acharya-part2',
    folder: 'src/data',
    fileName: 'acharyaDiseaseProtocolsPart2.ts',
    path: 'src/data/acharyaDiseaseProtocolsPart2.ts',
    language: 'ts',
    description: 'Disease-wise Acharya Samhita protocols (Part 2)',
    load: async () => (await import('../data/acharyaDiseaseProtocolsPart2.ts?raw')).default,
  },
  {
    id: 'acharya-part3',
    folder: 'src/data',
    fileName: 'acharyaDiseaseProtocolsPart3.ts',
    path: 'src/data/acharyaDiseaseProtocolsPart3.ts',
    language: 'ts',
    description: 'Disease-wise Acharya Samhita protocols (Part 3)',
    load: async () => (await import('../data/acharyaDiseaseProtocolsPart3.ts?raw')).default,
  },
  {
    id: 'modern-pharma',
    folder: 'src/data',
    fileName: 'modernPharmacotherapyData.ts',
    path: 'src/data/modernPharmacotherapyData.ts',
    language: 'ts',
    description: 'Modern medicine pharmacotherapy database mapped by disease',
    load: async () => (await import('../data/modernPharmacotherapyData.ts?raw')).default,
  },
  {
    id: 'server-backend',
    folder: 'backend',
    fileName: 'server.ts',
    path: 'server.ts',
    language: 'ts',
    description: 'Standalone Express server with ONLY /api/gemini/medical & /api/gemini/shloka-search routes',
    load: async () => {
      const mod = await import('../../server.ts?raw');
      return buildStandaloneMedicosServer(mod.default);
    },
  },
  {
    id: 'readme-setup',
    folder: 'Setup',
    fileName: 'README_SETUP.md',
    path: 'README_SETUP.md',
    language: 'md',
    description: 'Quick installation, folder layout, env variable & copy-paste usage guide',
    load: async () => README_SETUP_CONTENT,
  },
];

const FOLDER_ORDER = ['Setup', 'src/components', 'src/services', 'src/utils', 'src/data', 'backend'];

export const MedicosCodeExplorerView: React.FC<MedicosCodeExplorerViewProps> = ({
  isDark = false,
}) => {
  const [selectedFileId, setSelectedFileId] = useState<string>('ravi-assistant');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    Setup: true,
    'src/components': true,
    'src/services': true,
    'src/utils': true,
    'src/data': true,
    backend: true,
  });
  const [loadedCodeMap, setLoadedCodeMap] = useState<Record<string, string>>({});
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
  const [isBundlingAll, setIsBundlingAll] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(true);
  const [wordWrap, setWordWrap] = useState<boolean>(false);

  const selectedFile = useMemo(
    () => CODE_FILES.find((f) => f.id === selectedFileId) || CODE_FILES[0],
    [selectedFileId]
  );

  // Lazy-load the selected file's source code on demand
  useEffect(() => {
    if (loadedCodeMap[selectedFile.id] !== undefined) return;
    let cancelled = false;
    setIsLoadingFile(true);
    selectedFile
      .load()
      .then((content) => {
        if (!cancelled) {
          setLoadedCodeMap((prev) => ({ ...prev, [selectedFile.id]: content }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadedCodeMap((prev) => ({
            ...prev,
            [selectedFile.id]: `// Failed to load ${selectedFile.path}: ${String(err)}`,
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedFile, loadedCodeMap]);

  const activeCode = loadedCodeMap[selectedFile.id] ?? '';
  const activeLines = useMemo(() => (activeCode ? activeCode.split('\n') : []), [activeCode]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CODE_FILES;
    return CODE_FILES.filter(
      (f) =>
        f.fileName.toLowerCase().includes(q) ||
        f.folder.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const groupedFolders = useMemo(() => {
    const groups: Record<string, CodeFileSpec[]> = {};
    filteredFiles.forEach((file) => {
      if (!groups[file.folder]) groups[file.folder] = [];
      groups[file.folder].push(file);
    });
    return FOLDER_ORDER.filter((name) => groups[name]?.length).map((name) => ({
      name,
      files: groups[name],
    }));
  }, [filteredFiles]);

  const loadAllFiles = useCallback(async (): Promise<Record<string, string>> => {
    const nextMap: Record<string, string> = { ...loadedCodeMap };
    await Promise.all(
      CODE_FILES.map(async (f) => {
        if (nextMap[f.id] === undefined) {
          nextMap[f.id] = await f.load();
        }
      })
    );
    setLoadedCodeMap(nextMap);
    return nextMap;
  }, [loadedCodeMap]);

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyCurrent = async () => {
    if (!activeCode) return;
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopiedId(selectedFile.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCurrent = () => {
    if (!activeCode) return;
    triggerDownload(selectedFile.fileName, activeCode);
  };

  const buildCombinedBundle = (map: Record<string, string>) => {
    return CODE_FILES.map(
      (f) =>
        `================================================================================\n` +
        `FILE: ${f.path}\n` +
        `DESC: ${f.description}\n` +
        `================================================================================\n\n` +
        `${map[f.id] || ''}\n`
    ).join('\n\n');
  };

  const handleCopyAll = async () => {
    setIsBundlingAll(true);
    try {
      const map = await loadAllFiles();
      await navigator.clipboard.writeText(buildCombinedBundle(map));
      setCopiedId('ALL');
      setTimeout(() => setCopiedId(null), 2500);
    } finally {
      setIsBundlingAll(false);
    }
  };

  const handleDownloadAll = async () => {
    setIsBundlingAll(true);
    try {
      const map = await loadAllFiles();
      triggerDownload('ravi-medicos-assistant-code-bundle.txt', buildCombinedBundle(map));
    } finally {
      setIsBundlingAll(false);
    }
  };

  const toggleFolder = (folderName: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folderName]: !prev[folderName] }));
  };

  const formatBytes = (str: string) => {
    const bytes = new Blob([str]).size;
    return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  };

  return (
    <div className="space-y-4 pb-24 animate-in fade-in">
      {/* Top Header Banner */}
      <div className="p-4 rounded-3xl bg-linear-to-r from-slate-900 via-teal-900 to-emerald-800 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Code2 className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Ravi’s Assistant — Medicos Code
              </h2>
              <p className="text-[11px] text-emerald-100/90 mt-0.5">
                Folder-wise copy-paste code for Medicos Area, AI Shloka Search, Prakriti, Differential Diagnosis &amp; Prescription Pad (LifeOS Financial Solver excluded)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={isBundlingAll}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {isBundlingAll ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : copiedId === 'ALL' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Package className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'ALL' ? 'Copied All!' : 'Copy All Files'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={isBundlingAll}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Bundle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Explorer Layout: Folder Tree + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: Folder-wise File Tree */}
        <div
          className={`lg:col-span-4 rounded-3xl border overflow-hidden shadow-xs ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Folders &amp; Files ({CODE_FILES.length})
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search file or folder..."
                className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'
                }`}
              />
            </div>
          </div>

          <div className="max-h-[340px] lg:max-h-[68vh] overflow-y-auto p-2 space-y-1.5">
            {groupedFolders.map((group) => {
              const isOpen = expandedFolders[group.name] !== false;
              return (
                <div key={group.name} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleFolder(group.name)}
                    className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      isDark
                        ? 'text-slate-200 hover:bg-slate-800'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    {isOpen ? (
                      <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">{group.name}</span>
                    <span className="ml-auto text-[10px] font-mono text-slate-400">
                      {group.files.length}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="pl-5 space-y-0.5">
                      {group.files.map((file) => {
                        const isActive = file.id === selectedFile.id;
                        const isMd = file.language === 'md';
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => setSelectedFileId(file.id)}
                            className={`w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer ${
                              isActive
                                ? 'bg-emerald-600 text-white font-bold shadow-xs'
                                : isDark
                                ? 'text-slate-300 hover:bg-slate-800'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {isMd ? (
                              <FileText
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isActive ? 'text-emerald-100' : 'text-sky-500'
                                }`}
                              />
                            ) : (
                              <FileCode2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isActive ? 'text-emerald-100' : 'text-teal-500'
                                }`}
                              />
                            )}
                            <span className="truncate">{file.fileName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {groupedFolders.length === 0 && (
              <p className="text-center text-xs text-slate-400 py-6">
                No matching files found.
              </p>
            )}
          </div>
        </div>

        {/* RIGHT: Code Preview & Copy Controls */}
        <div
          className={`lg:col-span-8 rounded-3xl border overflow-hidden shadow-xs ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {/* File Header Bar */}
          <div
            className={`px-4 py-3 border-b space-y-2 ${
              isDark
                ? 'bg-slate-900 border-slate-800'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold font-mono text-emerald-700 dark:text-emerald-400 truncate">
                    {selectedFile.path}
                  </span>
                  {activeCode && (
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {activeLines.length} lines • {formatBytes(activeCode)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  {selectedFile.description}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowLineNumbers((v) => !v)}
                  title="Toggle line numbers"
                  className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    showLineNumbers
                      ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-400'
                      : 'bg-white border-slate-300 text-slate-500'
                  }`}
                >
                  <Hash className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWordWrap((v) => !v)}
                  title="Toggle word wrap"
                  className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    wordWrap
                      ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-400'
                      : 'bg-white border-slate-300 text-slate-500'
                  }`}
                >
                  <WrapText className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCurrent}
                  disabled={!activeCode || isLoadingFile}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyCurrent}
                  disabled={!activeCode || isLoadingFile}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {copiedId === selectedFile.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Code Body */}
          <div className="bg-slate-950 text-slate-100 max-h-[65vh] overflow-auto">
            {isLoadingFile ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Loading {selectedFile.fileName}...</span>
              </div>
            ) : (
              <pre
                className={`p-4 text-[11.5px] leading-relaxed font-mono select-text ${
                  wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
                }`}
              >
                {showLineNumbers ? (
                  <code>
                    {activeLines.map((line, idx) => (
                      <div key={idx} className="flex">
                        <span className="inline-block w-11 pr-3 text-right select-none text-slate-600 shrink-0">
                          {idx + 1}
                        </span>
                        <span className="flex-1">{line || ' '}</span>
                      </div>
                    ))}
                  </code>
                ) : (
                  <code>{activeCode}</code>
                )}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
