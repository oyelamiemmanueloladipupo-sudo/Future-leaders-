# Building the Release-Signed Android APK via GitHub Actions

This repository is pre-configured with **Capacitor** (`capacitor.config.json`) and a GitHub Actions workflow (`.github/workflows/build-android-apk.yml`) that compiles **Future Leaders CBT App** (`com.emmanueltech.futureleaderscbt`), applies the blue Future Leaders launcher icons, builds the Android release bundle, zipaligns it, signs it with **v1 + v2 + v3 APK signatures**, verifies it with `apksigner`, and uploads the downloadable **`future-leaders-cbt-release-signed.apk`**.

## 1. Push this project to GitHub
Click the **GitHub** button in AI Studio to connect and push your repository.

## 2. Create your permanent release keystore (Recommended)
Run this once on any computer with Java installed (or Cloud Shell) to generate your private signing key:

```bash
keytool -genkeypair -v \
  -keystore future-leaders-release.jks \
  -alias futureleaders \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Encode the keystore to base64:
- **Linux / macOS / Git Bash:** `base64 -w 0 future-leaders-release.jks`
- **Windows PowerShell:** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("future-leaders-release.jks"))`

> Keep `future-leaders-release.jks` and its password backed up safely — you need the **same keystore** to publish future updates over an installed copy. **Never commit the `.jks` file to GitHub.**

## 3. Add GitHub Repository Secrets
In your GitHub repository go to **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret Name | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 output from step 2 |
| `ANDROID_KEYSTORE_PASSWORD` | Your keystore password |
| `ANDROID_KEY_ALIAS` | `futureleaders` (or the alias you chose) |
| `ANDROID_KEY_PASSWORD` | Your key password |

*(If you run the workflow before adding secrets, it still succeeds by signing with a temporary keystore for testing — just add the 4 secrets above before distributing updates to students.)*

## 4. Download your Release-Signed APK
1. Open the **Actions** tab in your GitHub repository.
2. Select **Build Release-Signed Android APK** → click **Run workflow** (or push to `main`).
3. When it finishes (about 4–7 minutes), open the run and download **`future-leaders-cbt-v1.0.x-release-signed-apk`** from **Artifacts**.
4. Unzip and install **`future-leaders-cbt-release-signed.apk`** on any Android phone or tablet.
5. Push a tag like `v1.0.0` (`git tag v1.0.0 && git push origin v1.0.0`) to automatically attach the APK to a **GitHub Release**.

## 5. Firebase Google Sign-In note for Android WebView
Because the APK runs securely on `https://localhost`, make sure `localhost` is listed under **Firebase Console → Authentication → Settings → Authorized domains** (it is normally included by default).
