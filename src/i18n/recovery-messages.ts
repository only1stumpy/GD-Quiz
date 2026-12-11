import type {AppLocale} from "./locales";

const sequence = ["notFoundTitle", "notFoundBody", "missingTitle", "missingBody", "loadTitle", "loadBody"] as const;
type RecoveryKey = (typeof sequence)[number];
type RecoveryCopy = [string, string, string, string, string, string];

const copy: Record<AppLocale, RecoveryCopy> = {
  en: ["Page not found", "Check the address or return to the homepage.", "Challenge link unavailable", "The link may be incorrect or expired. Choose a mode to start a new round.", "Couldn't load the round", "Try again or choose a different mode."],
  ru: ["Страница не найдена", "Проверь адрес или вернись на главную.", "Ссылка на квиз недоступна", "Возможно, ссылка неверная или устарела. Выбери режим, чтобы начать новый раунд.", "Не удалось загрузить раунд", "Попробуй еще раз или выбери другой режим."],
  es: ["Página no encontrada", "Comprueba la dirección o vuelve al inicio.", "Enlace del reto no disponible", "El enlace puede ser incorrecto o haber caducado. Elige un modo para empezar otra ronda.", "No se pudo cargar la ronda", "Inténtalo de nuevo o elige otro modo."],
  pt: ["Página não encontrada", "Confira o endereço ou volte para o início.", "Link do desafio indisponível", "O link pode estar incorreto ou ter expirado. Escolha um modo para iniciar outra rodada.", "Não foi possível carregar a rodada", "Tente novamente ou escolha outro modo."],
  pl: ["Nie znaleziono strony", "Sprawdź adres lub wróć na stronę główną.", "Link do wyzwania jest niedostępny", "Link może być nieprawidłowy lub wygasł. Wybierz tryb, aby zacząć nową rundę.", "Nie udało się wczytać rundy", "Spróbuj ponownie lub wybierz inny tryb."],
  de: ["Seite nicht gefunden", "Prüfe die Adresse oder kehre zur Startseite zurück.", "Challenge-Link nicht verfügbar", "Der Link ist möglicherweise falsch oder abgelaufen. Wähle einen Modus für eine neue Runde.", "Runde konnte nicht geladen werden", "Versuche es erneut oder wähle einen anderen Modus."],
  tr: ["Sayfa bulunamadı", "Adresi kontrol et veya ana sayfaya dön.", "Mücadele bağlantısı kullanılamıyor", "Bağlantı yanlış olabilir veya süresi dolmuş olabilir. Yeni bir tur için mod seç.", "Tur yüklenemedi", "Tekrar dene veya başka bir mod seç."],
  id: ["Halaman tidak ditemukan", "Periksa alamat atau kembali ke beranda.", "Tautan tantangan tidak tersedia", "Tautannya mungkin salah atau kedaluwarsa. Pilih mode untuk memulai ronde baru.", "Ronde tidak dapat dimuat", "Coba lagi atau pilih mode lain."],
};

export function recoveryMessages(locale: AppLocale): Record<RecoveryKey, string> {
  return Object.fromEntries(sequence.map((key, index) => [key, copy[locale][index]])) as Record<RecoveryKey, string>;
}