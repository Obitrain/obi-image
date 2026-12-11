package com.margelo.nitro.obitrain.reactnativeimage

import android.content.Context
import android.os.Build
import coil3.ImageLoader
import coil3.Uri
import coil3.annotation.ExperimentalCoilApi
import coil3.request.allowRgb565
import coil3.disk.DiskCache
import coil3.disk.directory
import coil3.fetch.Fetcher
import coil3.gif.AnimatedImageDecoder
import coil3.gif.GifDecoder
import coil3.memory.MemoryCache
import coil3.network.CacheStrategy
import coil3.network.HttpException
import coil3.network.NetworkRequest
import coil3.network.NetworkResponse
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.Options
import coil3.video.VideoFrameDecoder

/** Library-owned Coil loader (never the app singleton), one per process. */
object ImageLoaders {
  @Volatile private var loader: ImageLoader? = null

  fun get(context: Context): ImageLoader =
    loader ?: synchronized(this) { loader ?: build(context.applicationContext).also { loader = it } }

  @OptIn(ExperimentalCoilApi::class) // CacheStrategy
  private fun build(app: Context): ImageLoader =
    ImageLoader.Builder(app)
      .memoryCache { MemoryCache.Builder().maxSizePercent(app, 0.10).build() } // decoded-to-size thumbs are small; 10% is plenty
      .allowRgb565(true) // opaque JPEGs decode to 16-bit: half the bitmap memory, no visible loss for thumbs
      .diskCache {
        DiskCache.Builder()
          .directory(app.cacheDir.resolve("obitrain_image_cache"))
          .maxSizeBytes(256L * 1024 * 1024)
          .build()
      }
      .components {
        add(DropCachedErrorFetcherFactory(OkHttpNetworkFetcherFactory(cacheStrategy = { SuccessOnlyCacheStrategy })))
        if (Build.VERSION.SDK_INT >= 28) add(AnimatedImageDecoder.Factory()) else add(GifDecoder.Factory())
        add(VideoFrameDecoder.Factory()) // local video files (picker) render their first frame
      }
      .build()
}

/** Caches 2xx (and 304 header refreshes) only: Coil's default also caches 404/410/…, then fails on them until eviction. */
@OptIn(ExperimentalCoilApi::class)
private object SuccessOnlyCacheStrategy : CacheStrategy {
  override suspend fun read(cacheResponse: NetworkResponse, networkRequest: NetworkRequest, options: Options) =
    CacheStrategy.DEFAULT.read(cacheResponse, networkRequest, options)

  override suspend fun write(
    cacheResponse: NetworkResponse?,
    networkRequest: NetworkRequest,
    networkResponse: NetworkResponse,
    options: Options,
  ): CacheStrategy.WriteResult =
    if (networkResponse.code in 200..299 || networkResponse.code == 304) {
      CacheStrategy.DEFAULT.write(cacheResponse, networkRequest, networkResponse, options)
    } else {
      CacheStrategy.WriteResult.DISABLED
    }
}

/** Drops an HTTP error cached by 0.3.2 and earlier and refetches once (Coil throws on it before asking the strategy). */
private class DropCachedErrorFetcherFactory(private val delegate: Fetcher.Factory<Uri>) : Fetcher.Factory<Uri> {
  override fun create(data: Uri, options: Options, imageLoader: ImageLoader): Fetcher? {
    val fetcher = delegate.create(data, options, imageLoader) ?: return null
    return Fetcher {
      try {
        fetcher.fetch()
      } catch (e: HttpException) {
        // Nothing cached means the error came from the network: report it.
        if (imageLoader.diskCache?.remove(options.diskCacheKey ?: data.toString()) != true) throw e
        delegate.create(data, options, imageLoader)?.fetch() ?: throw e
      }
    }
  }
}
