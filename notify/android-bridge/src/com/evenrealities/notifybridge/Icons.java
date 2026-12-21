package com.evenrealities.notifybridge;

public final class Icons {
    private Icons() {}

    public static final String KAKAO = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAQklEQVR4nGNgGJZg29dt/8nBRBtOicNoZjhRZtDdAvSwJcQn2QJywMBaQKklJCVVmuUDdEvI9MxwNXwUjIJRMEQBAJK4tkFKI2voAAAAAElFTkSuQmCC";
    public static final String SMS = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAOklEQVR4nGNgGFZg29dt/6mB8VpADUcODgvIDZah5wOyLaC5D2hmAU3zAbpFlPpmmBk+CkbBKBjCAAArWwdQzrQtPwAAAABJRU5ErkJggg==";
    public static final String CALL = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAT0lEQVR4nGNgGDZg29dt/5ExVfWjS5JqCUH9NLeAoBfJsASvIlINJ1o/tXxAHYWU6CFFA9m+JkYjJUGKYQA+TJbhxFpCkeGjYBSMglEAAQDK6iJQZ9WLOAAAAABJRU5ErkJggg==";
    public static final String EMAIL = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAWElEQVR4nGNgGAWkgG1ft/2nBiZoAaUOxKsAmSbVcIJ6kSVJsYRofeiSxFhCkh5skvg0kKoepyQpBpFlAbocqb4iTpLIZEyRBcSAgbeApkXFKBgFo4A2AADYP/MBtT4gowAAAABJRU5ErkJggg==";
    public static final String TELEGRAM = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAW0lEQVR4nGNgGCpg29dt/0GYZgYjY5oZTBUL8BlMkQXEGEyWBaQYTJIF5BhMlAWkGECSBeS4iCrBQ4pviTIcXTNNDEc2hJDhZBmMz0K6lDlD03CqGzwKRsHgAQARkorw5EjKqQAAAABJRU5ErkJggg==";
    public static final String KIMI = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAATklEQVR4nGNgGBFg29dt/7FhmhlMFYuIMYRsS0jVSJIl5LqKZAtIMZwkV4xaMLAWMNA6khnokUzJsYTi3Ez1ogKXJXQvVSk2eBSMAqIAAN4YDhC8gIvmAAAAAElFTkSuQmCC";
    public static final String GROK = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAATklEQVR4nGNgGFFg29dt/0F4aFoAM5xmllDNAmwGoBuOTw1ZriUWk+UTmhhOqiU0NZwuwUNWBBNjISF9FPmKbIMGzAKGIV/YjYJRMHAAAONPZdCtpou4AAAAAElFTkSuQmCC";
    public static final String OTHER = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAASUlEQVR4nGNgGDFg29dt/5ExTQ2nqiW4DKeaJbgMoooFhAyh2JKhbQGxmsm2hKYWEEqaFCVZcg2nSQ6nKqCLSwd/MIyCUTA4AQCJlQdQwVxFGAAAAABJRU5ErkJggg==";
    public static final String BLANK = "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAGElEQVR4nO3BAQ0AAADCoPdP7ewBFAAANwkYAAHw0wEXAAAAAElFTkSuQmCC";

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
