import path from "node:path";

export const getFileExtension = (fileName: string) => {
  return path.extname(fileName).slice(1).toLowerCase();
};
