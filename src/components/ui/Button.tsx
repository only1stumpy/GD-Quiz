import type { Difficulty } from "@/types/difficulty";

type ButtonType = "main" | Difficulty | "friend";

type Props = {
    textContent: string;
    onClick?: () => void;
    disabled?: boolean;
    type: ButtonType;
};

export function buttonClass(type: ButtonType) {
    return `ui-button ui-button--${type}`;
}

export function Button({ textContent, onClick, type, disabled }: Props) {
    return (
        <button className={buttonClass(type)} onClick={onClick} type="button" disabled={disabled}>
            {textContent}
        </button>
    );
}
