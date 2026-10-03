import { clsx, type ClassValue } from 'clsx';

/** Compose class names (conditional). Later classes do not override earlier ones automatically, so avoid conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
