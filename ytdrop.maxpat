{
	"patcher": {
		"fileversion": 1,
		"appversion": {
			"major": 9,
			"minor": 0,
			"revision": 2,
			"architecture": "x64",
			"modernui": 1
		},
		"classnamespace": "box",
		"rect": [
			80,
			80,
			1180,
			800
		],
		"openrect": [
			0,
			0,
			0,
			169
		],
		"bglocked": 0,
		"openinpresentation": 1,
		"default_fontsize": 12,
		"default_fontface": 0,
		"default_fontname": "Arial",
		"gridonopen": 1,
		"gridsize": [
			15,
			15
		],
		"gridsnaponopen": 1,
		"objectsnaponopen": 1,
		"statusbarvisible": 2,
		"toolbarvisible": 1,
		"lefttoolbarpinned": 0,
		"toptoolbarpinned": 0,
		"righttoolbarpinned": 0,
		"bottomtoolbarpinned": 0,
		"toolbars_unpinned_last_save": 0,
		"tallnewobj": 0,
		"boxanimatetime": 200,
		"enablehscroll": 1,
		"enablevscroll": 1,
		"devicewidth": 560,
		"description": "YTDrop 1.0. Downloads the audio from a YouTube or SoundCloud link, finds tempo, time signature and key, and lets you drag the file into the set.",
		"digest": "",
		"tags": "",
		"style": "",
		"subpatcher_template": "",
		"assistshowspatcherame": 0,
		"boxes": [
			{
				"box": {
					"id": "url",
					"maxclass": "textedit",
					"text": "",
					"fontsize": 11,
					"numinlets": 1,
					"numoutlets": 4,
					"outlettype": [
						"",
						"int",
						"",
						""
					],
					"bgcolor": [
						0.16,
						0.16,
						0.18,
						1
					],
					"textcolor": [
						0.95,
						0.95,
						0.95,
						1
					],
					"patching_rect": [
						30,
						40,
						392,
						22
					],
					"hint": "YouTube / SoundCloud / Bandcamp link, then Grab (or press Enter)",
					"presentation": 1,
					"presentation_rect": [
						6,
						6,
						392,
						22
					]
				}
			},
			{
				"box": {
					"id": "grab",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Grab",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "grab",
					"patching_rect": [
						440,
						40,
						72,
						22
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Grab",
							"parameter_shortname": "Grab",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						404,
						6,
						72,
						22
					]
				}
			},
			{
				"box": {
					"id": "paste",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Paste + Grab",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "paste",
					"patching_rect": [
						520,
						40,
						72,
						22
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Paste + Grab",
							"parameter_shortname": "Paste + Grab",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						482,
						6,
						72,
						22
					]
				}
			},
			{
				"box": {
					"id": "fmt",
					"maxclass": "umenu",
					"items": [
						"wav",
						",",
						"flac",
						",",
						"mp3",
						",",
						"m4a"
					],
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 3,
					"outlettype": [
						"int",
						"",
						""
					],
					"bgcolor": [
						0.16,
						0.16,
						0.18,
						1
					],
					"textcolor": [
						0.95,
						0.95,
						0.95,
						1
					],
					"patching_rect": [
						30,
						130,
						74,
						22
					],
					"hint": "output format",
					"presentation": 1,
					"presentation_rect": [
						6,
						34,
						74,
						22
					]
				}
			},
			{
				"box": {
					"id": "clip",
					"maxclass": "textedit",
					"text": "",
					"fontsize": 11,
					"numinlets": 1,
					"numoutlets": 4,
					"outlettype": [
						"",
						"int",
						"",
						""
					],
					"bgcolor": [
						0.16,
						0.16,
						0.18,
						1
					],
					"textcolor": [
						0.95,
						0.95,
						0.95,
						1
					],
					"patching_rect": [
						130,
						130,
						120,
						22
					],
					"hint": "optional clip range: 1:00-1:30  or  0:45-  or  -0:30",
					"presentation": 1,
					"presentation_rect": [
						86,
						34,
						120,
						22
					]
				}
			},
			{
				"box": {
					"id": "cliplabel",
					"maxclass": "comment",
					"text": "clip",
					"fontsize": 9,
					"textcolor": [
						0.7,
						0.7,
						0.7,
						1
					],
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						130,
						108,
						40,
						18
					],
					"presentation": 1,
					"presentation_rect": [
						176,
						37,
						30,
						18
					]
				}
			},
			{
				"box": {
					"id": "status",
					"maxclass": "comment",
					"text": "starting ...",
					"fontsize": 10,
					"textcolor": [
						0.7,
						0.7,
						0.7,
						1
					],
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						700,
						300,
						342,
						20
					],
					"presentation": 1,
					"presentation_rect": [
						214,
						36,
						340,
						20
					]
				}
			},
			{
				"box": {
					"id": "tilebtn",
					"maxclass": "ubutton",
					"numinlets": 1,
					"numoutlets": 4,
					"outlettype": [
						"bang",
						"bang",
						"",
						"int"
					],
					"patching_rect": [
						700,
						450,
						412,
						100
					],
					"hint": "click to get a drag chip for the last download",
					"presentation": 1,
					"presentation_rect": [
						6,
						62,
						412,
						100
					]
				}
			},
			{
				"box": {
					"id": "tilename",
					"maxclass": "comment",
					"text": "nothing downloaded yet",
					"fontsize": 12,
					"fontface": 1,
					"textcolor": [
						0.95,
						0.95,
						0.95,
						1
					],
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						710,
						350,
						392,
						24
					],
					"presentation": 1,
					"presentation_rect": [
						16,
						72,
						392,
						24
					]
				}
			},
			{
				"box": {
					"id": "tileinfo",
					"maxclass": "comment",
					"text": "",
					"fontsize": 11,
					"fontface": 1,
					"textcolor": [
						1,
						0.65,
						0,
						1
					],
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						710,
						376,
						392,
						20
					],
					"presentation": 1,
					"presentation_rect": [
						16,
						96,
						392,
						20
					]
				}
			},
			{
				"box": {
					"id": "tilehint",
					"maxclass": "comment",
					"fontsize": 9,
					"textcolor": [
						0.7,
						0.7,
						0.7,
						1
					],
					"linecount": 2,
					"text": "1. paste a link   2. Grab   3. click this box: an orange chip appears under your mouse.\nDrag the chip onto a track, into Simpler, or anywhere Live takes a file.",
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						710,
						400,
						392,
						32
					],
					"presentation": 1,
					"presentation_rect": [
						16,
						118,
						392,
						32
					]
				}
			},
			{
				"box": {
					"id": "bar",
					"maxclass": "rslider",
					"size": 101,
					"orientation": 1,
					"ignoreclick": 1,
					"bgcolor": [
						0.11,
						0.11,
						0.12,
						1
					],
					"fgcolor": [
						1,
						0.65,
						0,
						1
					],
					"bordercolor": [
						0.11,
						0.11,
						0.12,
						1
					],
					"numinlets": 2,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"patching_rect": [
						700,
						570,
						412,
						8
					],
					"presentation": 1,
					"presentation_rect": [
						9,
						150,
						406,
						8
					]
				}
			},
			{
				"box": {
					"id": "tilepanel",
					"maxclass": "panel",
					"bgcolor": [
						0.11,
						0.11,
						0.12,
						1
					],
					"bordercolor": [
						1,
						0.65,
						0,
						1
					],
					"border": 2,
					"rounded": 8,
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						700,
						340,
						412,
						100
					],
					"presentation": 1,
					"presentation_rect": [
						6,
						62,
						412,
						100
					]
				}
			},
			{
				"box": {
					"id": "openfolder",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Open folder",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "openfolder",
					"patching_rect": [
						440,
						130,
						130,
						22
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Open folder",
							"parameter_shortname": "Open folder",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						424,
						62,
						130,
						22
					]
				}
			},
			{
				"box": {
					"id": "reveal",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Reveal file",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "reveal",
					"patching_rect": [
						440,
						160,
						130,
						22
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Reveal file",
							"parameter_shortname": "Reveal file",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						424,
						90,
						130,
						22
					]
				}
			},
			{
				"box": {
					"id": "cancel",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Cancel",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "cancel",
					"patching_rect": [
						440,
						190,
						130,
						22
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Cancel",
							"parameter_shortname": "Cancel",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						424,
						118,
						130,
						22
					]
				}
			},
			{
				"box": {
					"id": "warpclip",
					"maxclass": "live.text",
					"mode": 0,
					"text": "Warp clip",
					"fontsize": 10,
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"parameter_enable": 1,
					"varname": "warpclip",
					"patching_rect": [
						440,
						220,
						130,
						20
					],
					"saved_attribute_attributes": {
						"valueof": {
							"parameter_longname": "Warp clip",
							"parameter_shortname": "Warp clip",
							"parameter_type": 2,
							"parameter_mmax": 1,
							"parameter_enum": [
								"val1",
								"val2"
							],
							"parameter_invisible": 1
						}
					},
					"presentation": 1,
					"presentation_rect": [
						424,
						146,
						130,
						20
					]
				}
			},
			{
				"box": {
					"id": "credit",
					"maxclass": "comment",
					"text": "YTDrop 1.0  ·  AGPL-3.0",
					"fontsize": 8,
					"textcolor": [
						0.7,
						0.7,
						0.7,
						1
					],
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						440,
						250,
						180,
						18
					]
				}
			},
			{
				"box": {
					"id": "node",
					"maxclass": "newobj",
					"text": "node.script ytdrop.js @autostart 1 @watch 1",
					"patching_rect": [
						30,
						520,
						260,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					],
					"saved_object_attributes": {
						"autostart": 1,
						"defer": 0,
						"watch": 1
					}
				}
			},
			{
				"box": {
					"id": "purl",
					"maxclass": "newobj",
					"text": "prepend url",
					"patching_rect": [
						30,
						80,
						80,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "psec",
					"maxclass": "newobj",
					"text": "prepend section",
					"patching_rect": [
						130,
						160,
						100,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "pfmt",
					"maxclass": "newobj",
					"text": "prepend format",
					"patching_rect": [
						30,
						160,
						95,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "triggrab",
					"maxclass": "newobj",
					"text": "t b b b b",
					"patching_rect": [
						440,
						70,
						70,
						22
					],
					"numinlets": 1,
					"numoutlets": 4,
					"outlettype": [
						"bang",
						"bang",
						"bang",
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "mgrab",
					"maxclass": "message",
					"text": "grab",
					"patching_rect": [
						300,
						240,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mreset",
					"maxclass": "message",
					"text": "reset",
					"patching_rect": [
						440,
						240,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "trigpaste",
					"maxclass": "newobj",
					"text": "t b b b",
					"patching_rect": [
						520,
						70,
						60,
						22
					],
					"numinlets": 1,
					"numoutlets": 3,
					"outlettype": [
						"bang",
						"bang",
						"bang"
					]
				}
			},
			{
				"box": {
					"id": "mpaste",
					"maxclass": "message",
					"text": "paste",
					"patching_rect": [
						360,
						240,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mopen",
					"maxclass": "message",
					"text": "openfolder",
					"patching_rect": [
						440,
						260,
						70,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mreveal",
					"maxclass": "message",
					"text": "reveal",
					"patching_rect": [
						520,
						260,
						45,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mcancel",
					"maxclass": "message",
					"text": "cancel",
					"patching_rect": [
						580,
						260,
						45,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mdrag",
					"maxclass": "message",
					"text": "drag",
					"patching_rect": [
						700,
						560,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "route",
					"maxclass": "newobj",
					"text": "route status name seturl ready progress info lom hint",
					"patching_rect": [
						30,
						560,
						320,
						22
					],
					"numinlets": 1,
					"numoutlets": 9,
					"outlettype": [
						"",
						"",
						"",
						"",
						"",
						"",
						"",
						"",
						""
					]
				}
			},
			{
				"box": {
					"id": "shint",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						600,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "lom",
					"maxclass": "newobj",
					"text": "js lom.js",
					"patching_rect": [
						500,
						520,
						60,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"",
						""
					]
				}
			},
			{
				"box": {
					"id": "mwarp",
					"maxclass": "message",
					"text": "warp",
					"patching_rect": [
						500,
						480,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "sinfo",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						400,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "sstatus",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						30,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "sname",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						120,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "surl",
					"maxclass": "newobj",
					"text": "prepend set",
					"patching_rect": [
						210,
						600,
						75,
						22
					],
					"numinlets": 1,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mzero",
					"maxclass": "message",
					"text": "0",
					"patching_rect": [
						30,
						100,
						30,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "mbar",
					"maxclass": "message",
					"text": "0 $1",
					"patching_rect": [
						300,
						600,
						40,
						22
					],
					"numinlets": 2,
					"numoutlets": 1,
					"outlettype": [
						""
					]
				}
			},
			{
				"box": {
					"id": "plugin",
					"maxclass": "newobj",
					"text": "plugin~",
					"patching_rect": [
						700,
						60,
						50,
						22
					],
					"numinlets": 1,
					"numoutlets": 2,
					"outlettype": [
						"signal",
						"signal"
					]
				}
			},
			{
				"box": {
					"id": "plugout",
					"maxclass": "newobj",
					"text": "plugout~",
					"patching_rect": [
						700,
						110,
						55,
						22
					],
					"numinlets": 2,
					"numoutlets": 2,
					"outlettype": [
						"signal",
						"signal"
					]
				}
			},
			{
				"box": {
					"id": "note",
					"maxclass": "comment",
					"linecount": 6,
					"fontsize": 11,
					"text": "YTDrop 1.0\nThe device downloads the audio from a link, finds tempo, time signature and key, and lets you drag the file into the set.\nIt needs yt-dlp, FFmpeg and Deno. See README.md.\nKeep all files of the download in one folder with this device.\nDownloads go to User Library/Samples/YTDrop.\nMessages to node.script: folder <path>, analyze 0/1, tag 0/1, update, cancel. See TECHNICAL.md.\nLicense: GNU AGPL v3 or later. See LICENSE.txt.",
					"numinlets": 1,
					"numoutlets": 0,
					"patching_rect": [
						30,
						630,
						620,
						90
					]
				}
			}
		],
		"lines": [
			{
				"patchline": {
					"source": [
						"url",
						0
					],
					"destination": [
						"purl",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"purl",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"clip",
						0
					],
					"destination": [
						"psec",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"psec",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"fmt",
						1
					],
					"destination": [
						"pfmt",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"pfmt",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"grab",
						0
					],
					"destination": [
						"triggrab",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"triggrab",
						0
					],
					"destination": [
						"mgrab",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mgrab",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"triggrab",
						1
					],
					"destination": [
						"url",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"triggrab",
						2
					],
					"destination": [
						"clip",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"triggrab",
						3
					],
					"destination": [
						"mreset",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mreset",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"paste",
						0
					],
					"destination": [
						"trigpaste",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"trigpaste",
						0
					],
					"destination": [
						"mpaste",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mpaste",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"trigpaste",
						1
					],
					"destination": [
						"clip",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"trigpaste",
						2
					],
					"destination": [
						"mreset",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"openfolder",
						0
					],
					"destination": [
						"mopen",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mopen",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"reveal",
						0
					],
					"destination": [
						"mreveal",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mreveal",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"cancel",
						0
					],
					"destination": [
						"mcancel",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mcancel",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"tilebtn",
						0
					],
					"destination": [
						"mdrag",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mdrag",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						7
					],
					"destination": [
						"shint",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"shint",
						0
					],
					"destination": [
						"tilehint",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"warpclip",
						0
					],
					"destination": [
						"mwarp",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mwarp",
						0
					],
					"destination": [
						"lom",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"lom",
						0
					],
					"destination": [
						"node",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						6
					],
					"destination": [
						"lom",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						5
					],
					"destination": [
						"sinfo",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"sinfo",
						0
					],
					"destination": [
						"tileinfo",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"node",
						0
					],
					"destination": [
						"route",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						0
					],
					"destination": [
						"sstatus",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"sstatus",
						0
					],
					"destination": [
						"status",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"lom",
						1
					],
					"destination": [
						"sstatus",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						1
					],
					"destination": [
						"sname",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"sname",
						0
					],
					"destination": [
						"tilename",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						2
					],
					"destination": [
						"surl",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"surl",
						0
					],
					"destination": [
						"url",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						3
					],
					"destination": [
						"mzero",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mzero",
						0
					],
					"destination": [
						"fmt",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"route",
						4
					],
					"destination": [
						"mbar",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"mbar",
						0
					],
					"destination": [
						"bar",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"plugin",
						0
					],
					"destination": [
						"plugout",
						0
					]
				}
			},
			{
				"patchline": {
					"source": [
						"plugin",
						1
					],
					"destination": [
						"plugout",
						1
					]
				}
			}
		],
		"dependency_cache": [],
		"autosave": 0
	}
}
