import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Download,
  FileJson,
  FolderOpen,
  HardDrive,
  Lock,
  LogIn,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { saveFilesToLocalDirectory } from '../engine/storageAdapter';
import {
  deleteCloudWorkspaceFile,
  getAtlasAuthSnapshot,
  listCloudWorkspaceFiles,
  readCloudWorkspaceJson,
  saveCloudWorkspaceJson,
  type CloudWorkspaceFile
} from '../yantra/yantraClient';
import type {
  ContainerSpec,
  MasterStandards,
  NonItCatalogItem,
  ProjectDeal,
  RackSku
} from '../types/mdc';

interface WorkspaceSaveOpenModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'save' | 'open';
  currentProject: ProjectDeal;
  skus: RackSku[];
  containerCatalog: ContainerSpec[];
  nonItCatalog: NonItCatalogItem[];
  standards: MasterStandards;
  driveToken: string;
  onGoogleSignIn: () => void;
  onImportLocalFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadedRemoteObject: (obj: unknown, fileName: string) => void;
  onDriveSyncStatus: (msg: string) => void;
}

export const WorkspaceSaveOpenModal: React.FC<WorkspaceSaveOpenModalProps> = ({
  isOpen,
  onClose,
  mode,
  currentProject,
  skus,
  containerCatalog,
  nonItCatalog,
  standards,
  onGoogleSignIn,
  onImportLocalFile,
  onLoadedRemoteObject,
  onDriveSyncStatus
}) => {
  const defaultFileName = `MDC_Deal_${(currentProject?.name || 'Project').replace(
    /[^a-zA-Z0-9_-]+/g,
    '_'
  )}.json`;

  const authSnap = getAtlasAuthSnapshot();
  const [activeTab, setActiveTab] = useState<'cloud' | 'local'>(() =>
    authSnap.signedIn ? 'cloud' : 'local'
  );
  const [targetFileName, setTargetFileName] = useState(defaultFileName);
  const [includeMasterBackup, setIncludeMasterBackup] = useState(false);

  const [cloudFiles, setCloudFiles] = useState<CloudWorkspaceFile[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTargetFileName(
      `MDC_Deal_${(currentProject?.name || 'Project').replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`
    );
    setStatusMsg('');
    setErrorMsg('');
    const snap = getAtlasAuthSnapshot();
    setActiveTab(snap.signedIn ? 'cloud' : 'local');
  }, [currentProject?.id, currentProject?.name, isOpen]);

  const refreshCloudList = async () => {
    const snap = getAtlasAuthSnapshot();
    if (!snap.signedIn) return;
    setLoadingCloud(true);
    setErrorMsg('');
    try {
      const items = await listCloudWorkspaceFiles();
      setCloudFiles(items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load cloud files.');
    } finally {
      setLoadingCloud(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'cloud' && authSnap.signedIn) {
      refreshCloudList();
    }
  }, [isOpen, activeTab, authSnap.signedIn]);

  if (!isOpen) return null;

  const providerLabel =
    authSnap.provider === 'microsoft' ? 'Microsoft OneDrive' : 'Google Drive';

  const handleLocalSave = async () => {
    const safeName = (targetFileName || defaultFileName)
      .trim()
      .replace(/[^a-zA-Z0-9_.-]+/g, '_');
    const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
    const payloadFiles = [
      { name: finalName, content: JSON.stringify(currentProject, null, 2) }
    ];
    if (includeMasterBackup) {
      payloadFiles.push({
        name: 'mdc_master_catalog.json',
        content: JSON.stringify(
          {
            schemaVersion: 'MDC_MASTER_CATALOG_V13',
            skus,
            containerCatalog,
            nonItCatalog,
            standards,
            exportedAt: new Date().toISOString()
          },
          null,
          2
        )
      });
    }
    try {
      const res = await saveFilesToLocalDirectory(payloadFiles);
      setStatusMsg(`Saved "${finalName}" to ${res.folderName}`);
      onDriveSyncStatus('Saved locally ✓');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setErrorMsg('Save cancelled or blocked by browser.');
      }
    }
  };

  const handleCloudSave = async () => {
    setSavingCloud(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const safeName = (targetFileName || defaultFileName)
        .trim()
        .replace(/[^a-zA-Z0-9_.-]+/g, '_');
      const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
      await saveCloudWorkspaceJson(finalName, currentProject);
      if (includeMasterBackup) {
        await saveCloudWorkspaceJson('mdc_master_catalog.json', {
          schemaVersion: 'MDC_MASTER_CATALOG_V13',
          skus,
          containerCatalog,
          nonItCatalog,
          standards,
          exportedAt: new Date().toISOString()
        });
      }
      onDriveSyncStatus(`Saved to ${providerLabel} ✓`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cloud save failed.');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleCloudOpen = async (file: CloudWorkspaceFile) => {
    setLoadingCloud(true);
    setErrorMsg('');
    try {
      const obj = await readCloudWorkspaceJson(file.id);
      onLoadedRemoteObject(obj, file.name);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to open cloud file.');
    } finally {
      setLoadingCloud(false);
    }
  };

  const handleCloudDelete = async (file: CloudWorkspaceFile) => {
    if (file.protectedMaster) return;
    if (!confirm(`Delete "${file.name}" from ${providerLabel}?`)) return;
    try {
      await deleteCloudWorkspaceFile(file.id, file.name);
      setCloudFiles(prev => prev.filter(f => f.id !== file.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete file.');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88dvh] text-xs">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider coral-text">
              MDC Unified Storage • Deals & Shared Master Catalogs
            </div>
            <h3 className="text-base font-black navy-text">
              {mode === 'save' ? 'Save Deal Proposal' : 'Open Deal or Master Catalog'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Storage Destination Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('cloud')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 border-b-2 font-bold transition ${
              activeTab === 'cloud'
                ? 'border-[#FF5539] coral-text'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>Cloud Drive {authSnap.signedIn ? `(${providerLabel})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 border-b-2 font-bold transition ${
              activeTab === 'local'
                ? 'border-[#FF5539] coral-text'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Local Device (.JSON)</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {mode === 'save' && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="block font-bold text-slate-700">File Name (.json)</label>
              <input
                type="text"
                value={targetFileName}
                onChange={e => setTargetFileName(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-mono font-bold text-slate-900"
              />
              <label className="flex items-center gap-2 text-slate-600 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMasterBackup}
                  onChange={e => setIncludeMasterBackup(e.target.checked)}
                />
                <span>
                  Also save shared Master Data copy (<code>mdc_master_catalog.json</code>)
                </span>
              </label>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-bold">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
              {statusMsg}
            </div>
          )}

          {/* TAB 1: CLOUD DRIVE */}
          {activeTab === 'cloud' && (
            <div className="space-y-3">
              {!authSnap.signedIn ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-3">
                  <Cloud className="w-7 h-7 coral-text mx-auto" />
                  <div className="font-bold text-slate-800 text-sm">
                    Sign In Once to Access Google Drive or OneDrive
                  </div>
                  <p className="text-slate-500">
                    Your top-right MDC account sign-in automatically connects your cloud drive—no separate Drive login needed.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoogleSignIn();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl navy-bg text-white font-bold"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In to Cloud</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] text-slate-500">
                      Connected as <strong className="text-slate-800">{authSnap.email || authSnap.name || providerLabel}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={refreshCloudList}
                      disabled={loadingCloud}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingCloud ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                    {loadingCloud ? (
                      <div className="p-6 text-center text-slate-400">
                        Loading {providerLabel} files...
                      </div>
                    ) : cloudFiles.length === 0 ? (
                      <div className="p-6 text-center text-slate-400">
                        No deal or master .json files found on {providerLabel} yet.
                      </div>
                    ) : (
                      cloudFiles.map(f => (
                        <div
                          key={f.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {f.protectedMaster ? (
                              <Lock className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                            ) : (
                              <FileJson className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">{f.name}</div>
                              {f.modifiedTime && (
                                <div className="text-[10px] text-slate-400">
                                  {String(f.modifiedTime).slice(0, 10)}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {mode === 'open' ? (
                              <button
                                type="button"
                                onClick={() => handleCloudOpen(f)}
                                className="px-2.5 py-1 rounded-lg navy-bg text-white font-bold"
                              >
                                Open
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTargetFileName(f.name)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 font-semibold text-[11px]"
                              >
                                Use Name
                              </button>
                            )}

                            {!f.protectedMaster && (
                              <button
                                type="button"
                                onClick={() => handleCloudDelete(f)}
                                className="p-1 rounded-lg text-red-600 hover:bg-red-50"
                                title="Delete file"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {mode === 'save' && (
                    <button
                      type="button"
                      disabled={savingCloud}
                      onClick={handleCloudSave}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl coral-bg text-white font-bold shadow-sm disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {savingCloud ? `Saving to ${providerLabel}...` : `Save to ${providerLabel}`}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: LOCAL DEVICE */}
          {activeTab === 'local' && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3 text-center">
              <HardDrive className="w-7 h-7 navy-text mx-auto" />
              <div className="font-bold text-slate-900 text-sm">
                {mode === 'save'
                  ? 'Save Deal JSON to Your Device'
                  : 'Open Deal, Master Catalog, or Supply JSON from Device'}
              </div>
              <p className="text-slate-500">
                {mode === 'save'
                  ? 'Pick a local folder (or browser download) to save a portable JSON copy.'
                  : 'Select any MDC deal (.json) or shared Master Catalog (.json) from your local files.'}
              </p>

              {mode === 'save' ? (
                <button
                  type="button"
                  onClick={handleLocalSave}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl navy-bg text-white font-bold"
                >
                  <Download className="w-4 h-4" />
                  <span>Choose Local Folder & Save</span>
                </button>
              ) : (
                <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl navy-bg text-white font-bold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Browse Local .JSON File</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={e => {
                      onImportLocalFile(e);
                      onClose();
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
