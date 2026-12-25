#[allow(dead_code)]
mod accuracy;

use std::{
  fs,
  time::{Duration, SystemTime, UNIX_EPOCH},
};

use accuracy::set_modified;
use notify::{
  Event, EventKind,
  event::{CreateKind, MetadataKind, ModifyKind, RemoveKind},
};
use rspack_paths::{AssertUtf8, InternedPath};
use rspack_watcher::{FsEventKind, TimeInfoEntry, testing::DirectoryAnalyzer};

fn notify(analyzer: &DirectoryAnalyzer, path: &InternedPath, kind: EventKind) {
  analyzer.on_native_event(Event::new(kind).add_path(path.as_std_path().to_owned()));
}

async fn next_events(analyzer: &mut DirectoryAnalyzer) -> Vec<(InternedPath, FsEventKind)> {
  tokio::time::timeout(Duration::from_secs(5), analyzer.next_events())
    .await
    .expect("expected a watcher event")
}

#[tokio::test]
async fn initial_scan_suppresses_replayed_directory_events_but_keeps_live_changes() {
  let tmp = tempfile::tempdir().expect("create tempdir");
  let root = tmp
    .path()
    .canonicalize()
    .expect("canonicalize")
    .assert_utf8();
  let dir = InternedPath::from(root.join("optional"));
  let marker = InternedPath::from(root.join("marker.js"));
  let old = UNIX_EPOCH + Duration::from_secs(1_600_000_000);
  fs::create_dir(dir.as_path()).expect("create optional directory");
  set_modified(&dir, old);
  let mut analyzer = DirectoryAnalyzer::default();
  analyzer
    .update(
      (vec![marker.clone()], vec![]),
      Default::default(),
      (vec![dir.clone()], vec![]),
    )
    .await
    .expect("register missing directory");
  // The initial scan should not report a change, even on filesystems with a recent birthtime.
  analyzer.scan(SystemTime::now() + Duration::from_secs(60));
  analyzer
    .update(Default::default(), Default::default(), Default::default())
    .await
    .expect("finish initial scan");
  let (files, _) = analyzer.collect_time_info_entries();
  assert!(
    files
      .iter()
      .any(|(p, e)| p == dir.as_str() && *e == TimeInfoEntry::ExistenceOnlyTimeEntry)
  );

  let create = EventKind::Create(CreateKind::Folder);
  let metadata = EventKind::Modify(ModifyKind::Metadata(MetadataKind::Any));
  notify(&analyzer, &dir, create);
  notify(&analyzer, &dir, metadata);
  // The analyzer processes the marker after the preceding entry stats.
  fs::write(marker.as_path(), "ready").expect("write marker");
  notify(&analyzer, &marker, EventKind::Create(CreateKind::File));
  assert_eq!(
    next_events(&mut analyzer).await,
    [(marker, FsEventKind::Create)]
  );

  let updated = old + Duration::from_secs(60);
  set_modified(&dir, updated);
  notify(&analyzer, &dir, metadata);
  assert_eq!(
    next_events(&mut analyzer).await,
    [(dir.clone(), FsEventKind::Change)]
  );

  fs::remove_dir(dir.as_path()).expect("remove directory");
  notify(&analyzer, &dir, EventKind::Remove(RemoveKind::Folder));
  assert_eq!(
    next_events(&mut analyzer).await,
    [(dir.clone(), FsEventKind::Remove)]
  );

  fs::create_dir(dir.as_path()).expect("recreate directory");
  set_modified(&dir, updated);
  notify(&analyzer, &dir, create);
  assert_eq!(
    next_events(&mut analyzer).await,
    [(dir, FsEventKind::Create)]
  );
}
