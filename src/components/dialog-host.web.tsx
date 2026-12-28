import { useEffect, useRef, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { getQuestion, onQuestion, type Question } from "./ask.web";
import { Button, Text } from "./ui";

/** Muestra las preguntas de la app. Usa el diálogo del navegador, que atrapa el foco y se cierra con Escape. */
export function DialogHost() {
  const question = useSyncExternalStore(onQuestion, getQuestion, getQuestion);
  return question && <Dialog key={question.title} {...question} />;
}

function Dialog({ title, message, options, destructive, answer }: Question) {
  const t = useTheme();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => (e.preventDefault(), answer(null))}
      onClick={(e) => e.target === box.current && answer(null)}
      style={{ margin: "auto", padding: 0, border: 0, borderRadius: 20, width: "min(400px, calc(100vw - 40px))", background: t.background, boxShadow: "0 8px 40px rgba(0,0,0,0.35)" }}
    >
      <View style={{ padding: 22, gap: 14 }}>
        <Text kind="title" accessibilityRole="header">{title}</Text>
        <Text>{message}</Text>
        <View style={{ gap: 10, paddingTop: 6 }}>
          {options.map((label, i) => (
            <Button key={label} label={label} kind={destructive ? "danger" : i ? "soft" : "primary"} onPress={() => answer(i)} />
          ))}
          <Button label="Cancelar" kind="soft" onPress={() => answer(null)} />
        </View>
      </View>
    </dialog>
  );
}
