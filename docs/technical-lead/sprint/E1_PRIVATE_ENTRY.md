# Private entry for the synthetic staging test

Use only a fresh command supplied by TL for this run. Old commands are consumed
or expired. Do not reuse the old seven-entry instructions or old account passwords.
This verifies the isolated synthetic staging project; it is not an athlete release.

## Prepare before starting

1. Both replacement passwords must be different and at least 12 characters long
   in Supabase itself. Keep them saved and available in your password manager.
   Changing only a saved password-manager entry does not change the account.
2. Keep the existing Supabase staging API Keys page open. Use the Publishable key
   beginning `sb_publishable_`, never a secret, service-role or legacy key.
3. Open a new, dedicated Terminal window with no work to preserve. TL will provide
   the complete command only after the source and fresh managed checks pass.

Copy the command first. Then copy the publishable key from its existing card when
Terminal asks for it; copying the command replaces the clipboard contents.
Never enter passwords, keys or emails at an ordinary shell prompt or into chat.

## Exactly three private entries

| Prompt | What to enter |
| --- | --- |
| Step 1/3: Existing publishable key | The existing staging key beginning `sb_publishable_` |
| Step 2/3: Account A password | The replacement A password you created privately |
| Step 3/3: Account B password | The different replacement B password you created privately |

No email address or account ID needs typing. TL verifies those against the
managed inventory and binds them into reviewed source before a run is released.

Type or paste one value only while its numbered `(hidden):` prompt is visible,
then press Return. Nothing appears while typing. Wait for `Step N/3 received`
and the next numbered prompt before entering another value. Each field allows
two minutes within the existing overall limit; the fresh approval has its own
expiry, which TL supplies with the command.

The command uses `exec` in a dedicated terminal so completion, timeout or
startup failure cannot return to an interactive shell that interprets late
password entries as commands. Do not remove that part of TL's command.

At `STOPPED`, `Private entry complete`, `PRIVATE ENTRY CLOSED`, or
`process completed`, stop typing. Wait for the process to finish, close that
terminal window and reply in the chat. Never type `finished` into Terminal.
Do not rerun the command. TL reads the redacted report independently.

## Current gate

Runs7 and8 are completed and consumed. Managed sign-in, online identity checks,
refresh, local logout and global logout have successful provider observations.
Separate managed inventories confirm zero session rows for the named fixtures.
See `E1_RUN7_RESULT.md` and `E1_RUN8_RESULT.md`. Run7 is independently QA verified;
run8 is also independently verified by QA source `a776790`. No current command may be rerun and no further
password entry is requested now. CORE-05 G1/G2 and the connected phone journey
remain open; these provider results alone do not accept the application.
