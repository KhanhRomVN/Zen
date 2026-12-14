import { useEffect, useRef, useState } from "react";
import { useSettings } from "@/context/SettingsContext";

export const useConversationToggles = () => {
  const { useSkillEnabled: globalUseSkillEnabled, setUseSkillEnabled } =
    useSettings();

  const [useSkillEnabled, setConversationUseSkillEnabled] = useState(
    globalUseSkillEnabled,
  );

  const didSyncSkillRef = useRef(false);

  useEffect(() => {
    if (!didSyncSkillRef.current && globalUseSkillEnabled !== undefined) {
      didSyncSkillRef.current = true;
      setConversationUseSkillEnabled(globalUseSkillEnabled);
    }
  }, [globalUseSkillEnabled]);

  const toggleUseSkill = () => {
    const next = !useSkillEnabled;
    setConversationUseSkillEnabled(next);
    setUseSkillEnabled(next);
  };

  return {
    useSkillEnabled,
    toggleUseSkill,
  };
};