import React, { createContext, useContext, useState, useEffect } from 'react';

const ElderlyModeContext = createContext();

export function ElderlyModeProvider({ children }) {
  const [isElderly, setIsElderly] = useState(() => {
    return localStorage.getItem('gdbus-elderly-mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('gdbus-elderly-mode', isElderly);
    if (isElderly) {
      document.documentElement.classList.add('elderly-mode');
    } else {
      document.documentElement.classList.remove('elderly-mode');
    }
  }, [isElderly]);

  return (
    <ElderlyModeContext.Provider value={{ isElderly, setIsElderly }}>
      {children}
    </ElderlyModeContext.Provider>
  );
}

export function useElderlyMode() {
  return useContext(ElderlyModeContext);
}