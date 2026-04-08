import { Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  Visibility,
  Language,
} from '../../../shared/models';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function renderCreateRoom(
  container: HTMLElement,
  socket: TypedSocket,
  onClose: () => void
) {
  container.innerHTML = `
    <div class="modal-overlay">
      <div class="modal create-room-modal">
        <h2>Create a Room</h2>

        <div class="form-group">
          <label>Visibility</label>
          <div class="radio-group">
            <label class="radio-option">
              <input type="radio" name="visibility" value="public" checked />
              <span>🌍 Public — anyone can find it</span>
            </label>
            <label class="radio-option">
              <input type="radio" name="visibility" value="private" />
              <span>🔒 Private — invite only</span>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label>Language</label>
          <div class="radio-group">
            <label class="radio-option">
              <input type="radio" name="language" value="english" checked />
              <span>🇬🇧 English</span>
            </label>
            <label class="radio-option">
              <input type="radio" name="language" value="dutch" />
              <span>🇳🇱 Dutch</span>
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button class="btn btn-primary" id="create-btn">🏗️ Create Room</button>
          <button class="btn btn-ghost" id="cancel-btn">Cancel</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('create-btn')?.addEventListener('click', () => {
    const visibility = (document.querySelector('input[name="visibility"]:checked') as HTMLInputElement)?.value as Visibility;
    const language = (document.querySelector('input[name="language"]:checked') as HTMLInputElement)?.value as Language;

    if (visibility && language) {
      socket.emit('room:create', { visibility, language });
      onClose();
    }
  });

  document.getElementById('cancel-btn')?.addEventListener('click', () => {
    onClose();
  });
}
