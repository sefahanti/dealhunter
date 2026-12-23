import Form from 'next/form';

// Steam profil linkini alır, sonucu /steam-listesi gösterir.
export default function SteamForm({ value = '' }) {
  return (
    <Form action="/steam-listesi" className="steam-form">
      <label className="field">
        Steam profil linkin ya da kullanıcı adın
        <input
          name="profil"
          defaultValue={value}
          placeholder="steamcommunity.com/id/kullaniciadin"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          maxLength={200}
          required
        />
      </label>
      <button type="submit" className="button">
        Listemi getir
      </button>
    </Form>
  );
}
