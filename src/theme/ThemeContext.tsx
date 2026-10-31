import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, ReactNode, useContext, useEffect, useState } from "react";
import {useColorScheme} from 'react-native';
import { DEFAULT_THEME_ID, getTheme, Theme, ThemeId } from "./themes";

const STORAGE_KEY = "theme.id.v2";

type ThemeContextValue = {
  theme: Theme;
  setThemeId: (id: ThemeId|'system') => void;
  selectedThemeId:ThemeId|'system';
  studyPlayer?:boolean;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: getTheme(DEFAULT_THEME_ID),
  setThemeId: () => {},
  selectedThemeId:DEFAULT_THEME_ID,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId|'system'>(DEFAULT_THEME_ID),system=useColorScheme();

  useEffect(() => {
    let active = true;
    Promise.all([AsyncStorage.getItem(STORAGE_KEY), AsyncStorage.getItem("theme.id")]).then(([saved, old]) => {
      if (active) setThemeIdState(saved==='system'?'system':getTheme(saved ?? (old === "dark" ? "dark" : DEFAULT_THEME_ID)).id);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const setThemeId = (id: ThemeId|'system') => {
    setThemeIdState(id);
    AsyncStorage.setItem(STORAGE_KEY, id).catch(() => {});
  };

  return (
    <ThemeContext.Provider value={{ theme: getTheme(themeId==='system'?system==='dark'?'dark':'routine':themeId), setThemeId,selectedThemeId:themeId }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}

export function useThemeControls(): ThemeContextValue {
  return useContext(ThemeContext);
}

/** Keep the established study player palette while V3 changes surrounding pages. */
export function StudyPlayerTheme({children}:{children:ReactNode}){
 const current=useContext(ThemeContext),t=current.theme;
 const theme=t.id==='routine'?{...t,colors:{...t.colors,background:'#FFFCF5',surface:'#FFFCF5',text:'#283D32',textMuted:'#657366',border:'#E3E7D9',primary:'#347B50',primarySoft:'#E6F1D5',inputBg:'#F3F3E7'}}:t;
 return <ThemeContext.Provider value={{...current,theme,studyPlayer:true}}>{children}</ThemeContext.Provider>;
}
export function useStudyPlayerStyle(){return !!useContext(ThemeContext).studyPlayer;}
export function EveningSceneTheme({children,enabled}:{children:ReactNode;enabled:boolean}){
 const current=useContext(ThemeContext),dark=getTheme('dark');
 return <ThemeContext.Provider value={enabled?{...current,theme:{...dark,colors:{...dark.colors,surface:'#102747',background:'#102747',card:'#183758',inputBg:'#234263',border:'#34516F',primary:'#15ACFA',primarySoft:'#1F4D71',text:'#FFFFFF',textMuted:'#BFCDDF'}}}:current}>{children}</ThemeContext.Provider>;
}
