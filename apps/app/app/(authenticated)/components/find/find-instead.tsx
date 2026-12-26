'use client';

import { SearchIcon } from 'lucide-react';
import { MAIN_ACTION } from '../shell/message-page';
import { useFind } from './find';

export function FindInstead() {
  const find = useFind();
  return (
    <button type="button" onClick={find} data-press className={MAIN_ACTION}>
      <SearchIcon aria-hidden className="size-5" />
      Find a seller
    </button>
  );
}
