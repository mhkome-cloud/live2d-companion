# Lumina — Live2D ライブ壁紙＆コンパニオン

`romaji-typing` の Live2D 風アバター3種類（女性キャラ「ミナ」・男性キャラ「ハルト」・目アバター「アイ」）を活用した、スマートフォン向けライブ壁紙＆コンパニオンアプリ（Web / PWA + Android ネイティブライブ壁紙 APK）です。

## 開発 → 簡易プレビュー → APK 化のワークフロー

1. **Web 内容を編集**（`src/` 配下）
2. **簡易プレビューで確認**:
   - **ローカル即座プレビュー（HMR）**: `bun run dev`
   - **スマホ実機 / ブラウザ向けプレビュー公開（約20秒）**: `bun run preview:deploy`
   - プレビュー画面の「カスタム → 📱 ホーム画面プレビュー」（または `?preview=home`）で、スマホのホーム画面アイコンを重ねた状態で配置や視線追従を確認できます。
3. **完成したら Android APK を一発ビルド**:
   - `bun run build:apk`
   - Web ビルド → Android アセット同期 → Gradle APK ビルド → `releases/lumina-live2d-wallpaper.apk` 出力まで自動実行されます。

## 主なコマンド

| コマンド | 用途 |
| --- | --- |
| `bun run dev` | Vite 開発サーバー起動（即時リロード） |
| `bun run build` | TypeScript チェック＋本番ビルド（`dist/`） |
| `bun run preview:local` | 本番ビルドをローカル（`http://localhost:8080`）で確認 |
| `bun run preview:deploy` | Cloud Run のプレビュー環境へ即時反映 |
| `bun run build:apk` | Android ネイティブライブ壁紙 APK を一括生成 |
