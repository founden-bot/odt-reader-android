# Called by name from the page that runs the reader (OpenFile.kt).
-keepclassmembers class co.slashtype.opendocument.** { @android.webkit.JavascriptInterface <methods>; }
# It has to stay in Android's own package (PdfMaker.java says why).
-keep class android.print.PdfMaker { *; }
-keep class android.print.PdfMaker$* { *; }
