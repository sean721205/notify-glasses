import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const icons = JSON.parse(readFileSync(join(root, 'src', 'icon-data.json'), 'utf8'))
const names = ['kakao', 'sms', 'call', 'email', 'telegram', 'kimi', 'grok', 'other', 'blank']

const fields = names.map((name) => `    public static final String ${name.toUpperCase()} = "${icons[name]}";`).join('\n')

const source = `package com.evenrealities.notifybridge;

public final class Icons {
    private Icons() {}

${fields}

    public static String forKind(String kind) {
        if ("kakao".equals(kind)) return KAKAO;
        if ("sms".equals(kind)) return SMS;
        if ("call".equals(kind)) return CALL;
        if ("email".equals(kind)) return EMAIL;
        if ("telegram".equals(kind)) return TELEGRAM;
        if ("kimi".equals(kind)) return KIMI;
        if ("grok".equals(kind)) return GROK;
        if ("other".equals(kind)) return OTHER;
        return BLANK;
    }
}
`

writeFileSync(
  join(root, 'android-bridge', 'src', 'com', 'evenrealities', 'notifybridge', 'Icons.java'),
  source,
)
console.log('Wrote Icons.java')
