/*
 * Copyright 2020 WICKLETS LLC
 *
 * This file is part of Wick Editor.
 *
 * Wick Editor is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Wick Editor is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Wick Editor.  If not, see <https://www.gnu.org/licenses/>.
 */

import React, { Component } from 'react';
import { DropTarget } from 'react-dnd';
import DragDropTypes from 'Editor/DragDropTypes.js';

import './_canvas.scss';
import styles from './_canvas.scss';

class Canvas extends Component {
  constructor (props) {
    super(props);

    this.canvasContainer = React.createRef();
    this.videoElement = React.createRef();
    this.referenceVideoInput = React.createRef();
    this.state = {
      referenceVideoUrl: null,
      referenceVideoName: '',
      referenceVideoOpacity: 0.5,
      referenceVideoDuration: 0,
      referenceVideoTime: 0,
      referenceVideoPlaying: false,
      referenceVideoBounds: null,
    };
  }

  componentDidMount() {
    this.attachProjectToComponent(this.props.project);

    this.updateCanvas(this.props.project);

    this.props.onRef(this);
  }

  componentDidUpdate () {
    this.updateCanvas(this.props.project);
    this.updateReferenceVideoBounds();
  }

  componentWillUnmount() {
    if (this.state.referenceVideoUrl) {
      URL.revokeObjectURL(this.state.referenceVideoUrl);
    }
  }

  attachProjectToComponent = (project) => {
    if(this.currentAttachedProject === project) return;
    this.currentAttachedProject = project;

    project.view.canvasBGColor = styles.editorCanvasBorder;
    project.view.canvasContainer = this.canvasContainer.current;
    project.view.resize();

    project.view.on('canvasModified', (e, actionName) => {
      this.props.projectDidChange({ actionName: `Canvas Modified ${actionName}` });
    });

    project.view.on('eyedropperPickedColor', (e) => {
      this.props.onEyedropperPickedColor(e);
    });
  }

  updateCanvas = (project) => {
    this.attachProjectToComponent(project);
  }

  updateReferenceVideoBounds = () => {
    if (!this.state.referenceVideoUrl || !this.canvasContainer.current) return;

    const project = this.props.project;
    const view = project.view.paper.view;
    const containerBounds = this.canvasContainer.current.getBoundingClientRect();
    const wrapperBounds = this.canvasContainer.current.parentElement.getBoundingClientRect();
    const focus = project.focus;
    const center = focus.isRoot
      ? new window.paper.Point(project.width / 2, project.height / 2)
      : new window.paper.Point(0, 0);
    const viewCenter = view.projectToView(center);
    const scale = view.zoom;
    const width = project.width * scale;
    const height = project.height * scale;
    const bounds = {
      left: containerBounds.left - wrapperBounds.left + viewCenter.x - width / 2,
      top: containerBounds.top - wrapperBounds.top + viewCenter.y - height / 2,
      width,
      height,
      rotation: view.rotation,
    };

    const currentBounds = this.state.referenceVideoBounds;
    if (!currentBounds || Object.keys(bounds).some(key => bounds[key] !== currentBounds[key])) {
      this.setState({ referenceVideoBounds: bounds });
    }
  }

  uploadReferenceVideo = (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;

    if (file.type && !file.type.startsWith('video/')) {
      this.props.toast('Please choose a video file.', 'error');
      return;
    }

    const referenceVideoUrl = URL.createObjectURL(file);
    if (this.state.referenceVideoUrl) {
      URL.revokeObjectURL(this.state.referenceVideoUrl);
    }
    this.setState({
      referenceVideoUrl,
      referenceVideoName: file.name,
      referenceVideoDuration: 0,
      referenceVideoTime: 0,
      referenceVideoPlaying: false,
    }, this.updateReferenceVideoBounds);
  }

  toggleReferenceVideoPlayback = () => {
    const video = this.videoElement.current;
    if (!video) return;

    if (video.paused) {
      video.play().catch(() => {
        this.props.toast('Could not play the reference video.', 'error');
      });
    } else {
      video.pause();
    }
  }

  seekReferenceVideo = (event) => {
    const video = this.videoElement.current;
    if (!video) return;

    const time = Number(event.target.value);
    video.currentTime = time;
    this.setState({ referenceVideoTime: time });
  }

  stepReferenceVideo = (direction) => {
    const video = this.videoElement.current;
    if (!video) return;

    const framerate = this.props.project.framerate || 24;
    video.pause();
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + direction / framerate));
    this.setState({ referenceVideoPlaying: false });
  }

  removeReferenceVideo = () => {
    if (this.state.referenceVideoUrl) {
      URL.revokeObjectURL(this.state.referenceVideoUrl);
    }
    this.setState({
      referenceVideoUrl: null,
      referenceVideoName: '',
      referenceVideoDuration: 0,
      referenceVideoTime: 0,
      referenceVideoPlaying: false,
      referenceVideoBounds: null,
    });
  }

  renderReferenceVideoControls = () => {
    const { referenceVideoUrl, referenceVideoName, referenceVideoOpacity, referenceVideoTime, referenceVideoDuration, referenceVideoPlaying } = this.state;

    return (
      <div className="reference-video-controls">
        <input
          ref={this.referenceVideoInput}
          type="file"
          accept="video/*"
          onChange={this.uploadReferenceVideo}
          className="reference-video-file-input"
          aria-label="Upload reference video"
        />
        <button
          type="button"
          className="reference-video-button"
          onClick={() => this.referenceVideoInput.current.click()}
        >
          {referenceVideoUrl ? 'Change Video' : 'Upload Reference Video'}
        </button>
        {referenceVideoUrl && (
          <div className="reference-video-options">
            <span className="reference-video-name" title={referenceVideoName}>{referenceVideoName}</span>
            <button type="button" className="reference-video-button" onClick={() => this.stepReferenceVideo(-1)} aria-label="Previous video frame">-1 frame</button>
            <button type="button" className="reference-video-button" onClick={this.toggleReferenceVideoPlayback}>
              {referenceVideoPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="reference-video-button" onClick={() => this.stepReferenceVideo(1)} aria-label="Next video frame">+1 frame</button>
            <input
              type="range"
              min="0"
              max={referenceVideoDuration || 0}
              step="any"
              value={referenceVideoTime}
              onChange={this.seekReferenceVideo}
              aria-label="Reference video position"
              disabled={!referenceVideoDuration}
            />
            <label className="reference-video-opacity">
              Opacity
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={referenceVideoOpacity}
                onChange={(event) => this.setState({ referenceVideoOpacity: Number(event.target.value) })}
                aria-label="Reference video opacity"
              />
            </label>
            <button type="button" className="reference-video-button" onClick={this.removeReferenceVideo}>Remove</button>
          </div>
        )}
      </div>
    );
  }

  render() {
    const { connectDropTarget, isOver } = this.props;
    const { referenceVideoUrl, referenceVideoOpacity, referenceVideoBounds, referenceVideoTime } = this.state;

    return connectDropTarget (
      <div id="canvas-container-wrapper" style={{width:"100%", height:"100%"}} aria-label="Canvas">
        { isOver && <div className="drag-drop-overlay" /> }
        <div id="wick-canvas-container" ref={this.canvasContainer}></div>
        {referenceVideoUrl && referenceVideoBounds && (
          <video
            ref={this.videoElement}
            src={referenceVideoUrl}
            className="reference-video-overlay"
            style={{
              left: referenceVideoBounds.left,
              top: referenceVideoBounds.top,
              width: referenceVideoBounds.width,
              height: referenceVideoBounds.height,
              opacity: referenceVideoOpacity,
              transform: `rotate(${referenceVideoBounds.rotation}deg)`,
            }}
            onLoadedMetadata={(event) => this.setState({
              referenceVideoDuration: event.target.duration,
              referenceVideoTime: event.target.currentTime,
            })}
            onTimeUpdate={(event) => {
              const time = event.target.currentTime;
              if (Math.abs(time - referenceVideoTime) >= 0.05) {
                this.setState({ referenceVideoTime: time });
              }
            }}
            onPlay={() => this.setState({ referenceVideoPlaying: true })}
            onPause={() => this.setState({ referenceVideoPlaying: false })}
            onError={() => this.props.toast('Could not load the reference video.', 'error')}
            muted
            playsInline
          />
        )}
        {this.renderReferenceVideoControls()}
      </div>
    )
  }
}

// react-dnd drag and drop target params
const canvasTarget = {
  drop(props, monitor, component) {
    const dropLocation = monitor.getClientOffset();
    let draggedItem = monitor.getItem();
    if(draggedItem.files && draggedItem.files.length > 0) {
      // Dropped a file from native filesystem
      if(draggedItem.files[0].name.endsWith('.wick')) {
        // Wick Project (.wick file)
        var file = draggedItem.files[0];
        props.importProjectAsWickFile(file);
      } else {
        // Assets (images, sounds, etc)
        props.createAssets(draggedItem.files, [], {create: true, location: dropLocation});
      }
    } else {
      // Dropped an asset from the asset library
      props.createImageFromAsset(draggedItem.uuid, dropLocation.x, dropLocation.y);
    }
  }
}

function collect(connect, monitor) {
  return {
    connectDropTarget: connect.dropTarget(),
    isOver: monitor.isOver(),
  };
}

export default DropTarget(DragDropTypes.CANVAS, canvasTarget, collect)(Canvas);
