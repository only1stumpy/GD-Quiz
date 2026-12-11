import { create } from "zustand";
import type { LevelData } from "@/types/level";

interface QuizState {
  selectedLevels: LevelData[];
  setSelectedLevels: (levels: LevelData[]) => void;
  reset: () => void;
}

const useQuizStore = create<QuizState>((set) => ({
  selectedLevels: [],
  setSelectedLevels: (levels) => set({ selectedLevels: levels }),
  reset: () => set({ selectedLevels: [] }),
}));

export default useQuizStore;
