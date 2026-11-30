/** Mesma regra do @ValidPassword do backend: 8 a 20 caracteres, número, minúscula, maiúscula e especial. */
export const REGRA_SENHA = /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!])(?=\S+$).{8,20}$/;

export const MENSAGEM_REGRA_SENHA =
  'A senha deve ter de 8 a 20 caracteres, com letra maiúscula, minúscula, número e um destes caracteres: @ # $ % ^ & + = !';

export const REGRA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
