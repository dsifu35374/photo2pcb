return {
  version: eda.sys_Environment.getEditorCurrentVersion(),
  isClient: eda.sys_Environment.isClient(),
  projects: await eda.sys_FileSystem.getProjectsPaths(),
  eda: await eda.sys_FileSystem.getEdaPath(),
  libraries: await eda.sys_FileSystem.getLibrariesPaths()
};
